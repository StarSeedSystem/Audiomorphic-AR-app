import AVFoundation
import CoreMedia
import Foundation
import Vision

// Sidecar nativo de Apple Vision para macOS inspirado y compatible con https://github.com/ojrgb/appletd
// Ejecuta inferencia en Apple Neural Engine (VNDetectFaceLandmarksRequest constelación 76 + VNDetectHumanRectanglesRequest)
// fuera del hilo principal y publica posición 3D métrica (X, Y, Z frente a pantalla) + ángulos continuos (pitch, yaw, roll).

struct SpatialFrameOutput: Codable {
    let source: String
    let found: Bool
    let personOnly: Bool
    let quality: Double
    let xM: Double
    let yM: Double
    let zM: Double
    let pitchDeg: Double
    let yawDeg: Double
    let rollDeg: Double
    let viewAngleXDeg: Double
    let viewAngleYDeg: Double
    let seq: Int
}

final class AppleTDMacVisionDelegate: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    private let sequenceHandler = VNSequenceRequestHandler()
    private let faceRequest = VNDetectFaceLandmarksRequest()
    private let humanRequest = VNDetectHumanRectanglesRequest()
    private var seq: Int = 0
    private var calibratedRestAspect: Double = 1.15
    private var calibratedRestNoseFrac: Double = 0.56
    private var calibrationSamples: Int = 0
    private let encoder = JSONEncoder()

    override init() {
        super.init()
        if #available(macOS 10.15, *) {
            faceRequest.constellation = .constellation76Points
        }
        if #available(macOS 12.0, *) {
            humanRequest.upperBodyOnly = true
        }
    }

    // Intersección estructural de las 3 regiones que comparten la punta de la nariz (ojrgb/appletd/face_types.py `nose_tip_point`)
    private func findNoseTip(landmarks: VNFaceLandmarks2D) -> CGPoint? {
        guard let nose = landmarks.nose?.normalizedPoints,
              let crest = landmarks.noseCrest?.normalizedPoints,
              let median = landmarks.medianLine?.normalizedPoints,
              !nose.isEmpty, !crest.isEmpty, !median.isEmpty else {
            return landmarks.noseCrest?.normalizedPoints.last ?? landmarks.nose?.normalizedPoints.first
        }

        func key(_ p: CGPoint) -> String {
            return String(format: "%.5f_%.5f", Double(p.x), Double(p.y))
        }

        let crestSet = Set(crest.map(key))
        let medianSet = Set(median.map(key))
        var candidates: [CGPoint] = []
        for pt in nose {
            let k = key(pt)
            if crestSet.contains(k) && medianSet.contains(k) {
                candidates.append(pt)
            }
        }
        if candidates.count == 1 {
            return candidates[0]
        }
        return crest.last ?? nose[nose.count / 2]
    }

    private func regionCentroid(_ region: VNFaceLandmarkRegion2D?) -> CGPoint? {
        guard let pts = region?.normalizedPoints, !pts.isEmpty else { return nil }
        var sx: CGFloat = 0
        var sy: CGFloat = 0
        for p in pts {
            sx += p.x
            sy += p.y
        }
        return CGPoint(x: sx / CGFloat(pts.count), y: sy / CGFloat(pts.count))
    }

    func captureOutput(_ output: AVCaptureOutput,
                       didOutput sampleBuffer: CMSampleBuffer,
                       from connection: AVCaptureConnection) {
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let widthPx = Double(CVPixelBufferGetWidth(pixelBuffer))
        let heightPx = Double(CVPixelBufferGetHeight(pixelBuffer))
        if widthPx <= 0 || heightPx <= 0 { return }

        seq = (seq + 1) % 16_777_216

        do {
            try sequenceHandler.perform([faceRequest, humanRequest], on: pixelBuffer, orientation: .up)
        } catch {
            return
        }

        let focalPx = max(widthPx, heightPx) / (2.0 * tan(29.0 * Double.pi / 180.0))

        if let faces = faceRequest.results, !faces.isEmpty {
            // Ordenar por cercanía/tamaño (rostro principal frente a la pantalla)
            let primary = faces.max(by: { ($0.boundingBox.width * $0.boundingBox.height) < ($1.boundingBox.width * $1.boundingBox.height) })!
            let box = primary.boundingBox // origen abajo-izquierda en Vision
            let quality = Double(primary.faceCaptureQuality ?? primary.confidence)

            var pitchDeg = 0.0
            var yawDeg = 0.0
            var rollDeg = 0.0
            var eyeMidPxX = (Double(box.origin.x) + Double(box.size.width) * 0.5) * widthPx
            var eyeMidPxY = (1.0 - (Double(box.origin.y) + Double(box.size.height) * 0.62)) * heightPx
            var zMeters = max(0.24, min(2.6, (0.155 * focalPx) / max(24.0, Double(box.size.width) * widthPx)))

            if let lm = primary.landmarks {
                let leftPupil = lm.leftPupil?.normalizedPoints.first ?? regionCentroid(lm.leftEye)
                let rightPupil = lm.rightPupil?.normalizedPoints.first ?? regionCentroid(lm.rightEye)
                let noseTip = findNoseTip(landmarks: lm)
                let mouthCenter = regionCentroid(lm.innerLips) ?? regionCentroid(lm.outerLips)

                if let lp = leftPupil, let rp = rightPupil {
                    // Convertir de espacio de caja de Vision (origen inferior-izquierdo) a píxeles cuadrados
                    let lx = (Double(box.origin.x) + Double(lp.x) * Double(box.size.width)) * widthPx
                    let ly = (Double(box.origin.y) + Double(lp.y) * Double(box.size.height)) * heightPx
                    let rx = (Double(box.origin.x) + Double(rp.x) * Double(box.size.width)) * widthPx
                    let ry = (Double(box.origin.y) + Double(rp.y) * Double(box.size.height)) * heightPx

                    // Asegurar orden espacial izquierda-derecha en imagen
                    let (eyeL, eyeR) = lx <= rx ? ((lx, ly), (rx, ry)) : ((rx, ry), (lx, ly))
                    let acrossX = eyeR.0 - eyeL.0
                    let acrossY = eyeR.1 - eyeL.1
                    let separation = hypot(acrossX, acrossY)

                    if separation > 4.0 {
                        // ROLL exacto (en sistema Vision Y hacia arriba)
                        rollDeg = atan2(acrossY, acrossX) * 180.0 / Double.pi
                        let midX = (eyeL.0 + eyeR.0) * 0.5
                        let midY = (eyeL.1 + eyeR.1) * 0.5
                        eyeMidPxX = midX
                        eyeMidPxY = heightPx - midY // sistema de pantalla Y hacia abajo

                        let unitAcrossX = acrossX / separation
                        let unitAcrossY = acrossY / separation
                        let unitDownX = unitAcrossY
                        let unitDownY = -unitAcrossX

                        var noseDownOffset: Double? = nil
                        if let nt = noseTip {
                            let nx = (Double(box.origin.x) + Double(nt.x) * Double(box.size.width)) * widthPx
                            let ny = (Double(box.origin.y) + Double(nt.y) * Double(box.size.height)) * heightPx
                            let along = (nx - midX) * unitAcrossX + (ny - midY) * unitAcrossY
                            noseDownOffset = (nx - midX) * unitDownX + (ny - midY) * unitDownY
                            let ratioYaw = max(-1.0, min(1.0, along / (separation * 0.5)))
                            // Negado por espejo frontal: girar cabeza a la derecha del usuario -> yaw positivo
                            yawDeg = -asin(ratioYaw) * 180.0 / Double.pi
                        }

                        if let mc = mouthCenter {
                            let mx = (Double(box.origin.x) + Double(mc.x) * Double(box.size.width)) * widthPx
                            let my = (Double(box.origin.y) + Double(mc.y) * Double(box.size.height)) * heightPx
                            let downFace = (mx - midX) * unitDownX + (my - midY) * unitDownY
                            let ratio = abs(downFace) / separation
                            let noseFrac = noseDownOffset != nil ? max(0.18, min(0.92, noseDownOffset! / max(4.0, downFace))) : calibratedRestNoseFrac
                            if abs(yawDeg) < 8.0 && abs(rollDeg) < 8.0 && calibrationSamples < 45 && ratio > 0.85 && ratio < 1.45 {
                                calibratedRestAspect = calibratedRestAspect * 0.92 + ratio * 0.08
                                if noseDownOffset != nil {
                                    calibratedRestNoseFrac = calibratedRestNoseFrac * 0.92 + noseFrac * 0.08
                                }
                                calibrationSamples += 1
                            }
                            if noseDownOffset != nil {
                                pitchDeg = max(-42.0, min(42.0, (calibratedRestNoseFrac - noseFrac) * 115.0))
                            } else {
                                let shortening = (calibratedRestAspect - ratio) / calibratedRestAspect
                                pitchDeg = asin(max(-1.0, min(1.0, shortening))) * 180.0 / Double.pi
                            }
                        }

                        // Profundidad métrica Z (metros) compensada por escorzo de yaw
                        let yawCos = max(0.55, cos(yawDeg * Double.pi / 180.0 * 0.65))
                        let trueIpdPx = separation / yawCos
                        zMeters = max(0.22, min(2.6, (0.063 * focalPx) / trueIpdPx))
                    }
                }
            }

            // Posición 3D exacta respecto al centro físico de la pantalla (cámara frontal espejo: X derecha usuario = +X)
            let xMeters = -((eyeMidPxX - widthPx * 0.5) / focalPx) * zMeters
            let yMeters = -((eyeMidPxY - heightPx * 0.5) / focalPx) * zMeters
            let viewAngleYDeg = atan2(xMeters, zMeters) * 180.0 / Double.pi
            let viewAngleXDeg = atan2(yMeters, zMeters) * 180.0 / Double.pi

            emit(SpatialFrameOutput(
                source: "appletd-vision",
                found: true,
                personOnly: false,
                quality: quality,
                xM: xMeters,
                yM: yMeters,
                zM: zMeters,
                pitchDeg: pitchDeg,
                yawDeg: yawDeg,
                rollDeg: -rollDeg,
                viewAngleXDeg: viewAngleXDeg,
                viewAngleYDeg: viewAngleYDeg,
                seq: seq
            ))
            return
        }

        // Respaldo de detección de persona completa/torso si está lejos y el rostro aún no resuelve landmarks
        if let humans = humanRequest.results, !humans.isEmpty {
            let primary = humans.max(by: { ($0.boundingBox.width * $0.boundingBox.height) < ($1.boundingBox.width * $1.boundingBox.height) })!
            let box = primary.boundingBox
            let centerX = (Double(box.origin.x) + Double(box.size.width) * 0.5) * widthPx
            let headEstY = (1.0 - (Double(box.origin.y) + Double(box.size.height) * 0.82)) * heightPx
            let zMeters = max(0.45, min(3.2, (0.46 * focalPx) / max(32.0, Double(box.size.width) * widthPx)))
            let xMeters = -((centerX - widthPx * 0.5) / focalPx) * zMeters
            let yMeters = -((headEstY - heightPx * 0.5) / focalPx) * zMeters

            emit(SpatialFrameOutput(
                source: "appletd-vision",
                found: true,
                personOnly: true,
                quality: Double(primary.confidence),
                xM: xMeters,
                yM: yMeters,
                zM: zMeters,
                pitchDeg: 0.0,
                yawDeg: 0.0,
                rollDeg: 0.0,
                viewAngleXDeg: atan2(yMeters, zMeters) * 180.0 / Double.pi,
                viewAngleYDeg: atan2(xMeters, zMeters) * 180.0 / Double.pi,
                seq: seq
            ))
            return
        }

        emit(SpatialFrameOutput(
            source: "appletd-vision",
            found: false,
            personOnly: false,
            quality: 0.0,
            xM: 0.0,
            yM: 0.0,
            zM: 0.62,
            pitchDeg: 0.0,
            yawDeg: 0.0,
            rollDeg: 0.0,
            viewAngleXDeg: 0.0,
            viewAngleYDeg: 0.0,
            seq: seq
        ))
    }

    private func emit(_ frame: SpatialFrameOutput) {
        guard let data = try? encoder.encode(frame),
              let line = String(data: data, encoding: .utf8) else { return }
        FileHandle.standardOutput.write((line + "\n").data(using: .utf8)!)
    }
}

final class SidecarRunner {
    private let session = AVCaptureSession()
    private let queue = DispatchQueue(label: "com.audiomorphic.appletd.vision", qos: .userInteractive)
    private let delegate = AppleTDMacVisionDelegate()

    func start(preferredDeviceUniqueId: String?) throws {
        session.beginConfiguration()
        session.sessionPreset = .vga640x480

        var devTypes: [AVCaptureDevice.DeviceType] = [.builtInWideAngleCamera]
        if #available(macOS 14.0, *) {
            devTypes.append(.external)
        } else {
            devTypes.append(.externalUnknown)
        }
        let discovery = AVCaptureDevice.DiscoverySession(
            deviceTypes: devTypes,
            mediaType: .video,
            position: .unspecified
        )

        let device: AVCaptureDevice?
        if let uid = preferredDeviceUniqueId, !uid.isEmpty,
           let matched = discovery.devices.first(where: { $0.uniqueID == uid }) {
            device = matched
        } else {
            device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front)
                ?? AVCaptureDevice.default(for: .video)
                ?? discovery.devices.first
        }

        guard let cam = device else {
            throw NSError(domain: "AppleTDVision", code: 1, userInfo: [NSLocalizedDescriptionKey: "No camera found"])
        }

        let input = try AVCaptureDeviceInput(device: cam)
        if session.canAddInput(input) {
            session.addInput(input)
        }

        let output = AVCaptureVideoDataOutput()
        output.alwaysDiscardsLateVideoFrames = true
        output.videoSettings = [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA
        ]
        output.setSampleBufferDelegate(delegate, queue: queue)
        if session.canAddOutput(output) {
            session.addOutput(output)
        }

        session.commitConfiguration()
        session.startRunning()
    }
}

let preferredCam = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : nil
let runner = SidecarRunner()
do {
    try runner.start(preferredDeviceUniqueId: preferredCam)
    RunLoop.main.run()
} catch {
    FileHandle.standardError.write(("AppleTDVision error: \(error.localizedDescription)\n").data(using: .utf8)!)
    exit(1)
}
