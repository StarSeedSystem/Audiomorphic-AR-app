package com.audiomorphic.ar;

import com.getcapacitor.BridgeActivity;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.Surface;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import java.util.Locale;

public class MainActivity extends BridgeActivity implements SensorEventListener {
    private static final int REQ_SPATIAL_MEDIA_PERMS = 4321;
    private SensorManager sensorManager;
    private Sensor activeMotionSensor;
    private int activeSensorType = 0;
    private final float[] rotMatrix = new float[9];
    private final float[] remappedMatrix = new float[9];
    private volatile boolean imuActive = false;
    private volatile double imuBetaDeg = 0.0;
    private volatile double imuGammaDeg = 0.0;
    private boolean jsBridgeAttached = false;

    public class AndroidSpatialSensorsBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return activeMotionSensor != null;
        }

        @JavascriptInterface
        public boolean isActive() {
            return imuActive;
        }

        @JavascriptInterface
        public double getBeta() {
            return imuBetaDeg;
        }

        @JavascriptInterface
        public double getGamma() {
            return imuGammaDeg;
        }

        @JavascriptInterface
        public String getOrientationJson() {
            return String.format(
                Locale.US,
                "{\"active\":%b,\"beta\":%.4f,\"gamma\":%.4f}",
                imuActive,
                imuBetaDeg,
                imuGammaDeg
            );
        }

        @JavascriptInterface
        public boolean ensureCameraPermission() {
            if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED) {
                return true;
            }
            ActivityCompat.requestPermissions(
                MainActivity.this,
                new String[] { Manifest.permission.CAMERA },
                REQ_SPATIAL_MEDIA_PERMS
            );
            return false;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Pre-configure window for complete immersive full screen before inflation
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(
            WindowManager.LayoutParams.FLAG_FULLSCREEN,
            WindowManager.LayoutParams.FLAG_FULLSCREEN
        );

        super.onCreate(savedInstanceState);
        initNativeSpatialSensors();
        attachNativeSensorBridge();
        setupEdgeToEdgeFullscreen();
    }

    private void initNativeSpatialSensors() {
        try {
            sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            if (sensorManager == null) return;
            Sensor gameRot = sensorManager.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
            if (gameRot != null) {
                activeMotionSensor = gameRot;
                activeSensorType = Sensor.TYPE_GAME_ROTATION_VECTOR;
                return;
            }
            Sensor rotVec = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (rotVec != null) {
                activeMotionSensor = rotVec;
                activeSensorType = Sensor.TYPE_ROTATION_VECTOR;
                return;
            }
            Sensor accel = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            if (accel != null) {
                activeMotionSensor = accel;
                activeSensorType = Sensor.TYPE_ACCELEROMETER;
            }
        } catch (Throwable ignored) {}
    }

    private void attachNativeSensorBridge() {
        if (jsBridgeAttached) return;
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView wv = getBridge().getWebView();
                wv.addJavascriptInterface(new AndroidSpatialSensorsBridge(), "AndroidSpatialSensors");
                jsBridgeAttached = true;
            }
        } catch (Throwable ignored) {}
    }

    private int getDisplayRotationEnum() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Display d = getDisplay();
                if (d != null) return d.getRotation();
            }
            WindowManager wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
            if (wm != null && wm.getDefaultDisplay() != null) {
                return wm.getDefaultDisplay().getRotation();
            }
        } catch (Throwable ignored) {}
        return Surface.ROTATION_0;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.values == null) return;
        int rot = getDisplayRotationEnum();
        if (activeSensorType == Sensor.TYPE_GAME_ROTATION_VECTOR || activeSensorType == Sensor.TYPE_ROTATION_VECTOR) {
            SensorManager.getRotationMatrixFromVector(rotMatrix, event.values);
            int axisX = SensorManager.AXIS_X;
            int axisY = SensorManager.AXIS_Y;
            if (rot == Surface.ROTATION_90) {
                axisX = SensorManager.AXIS_Y;
                axisY = SensorManager.AXIS_MINUS_X;
            } else if (rot == Surface.ROTATION_180) {
                axisX = SensorManager.AXIS_MINUS_X;
                axisY = SensorManager.AXIS_MINUS_Y;
            } else if (rot == Surface.ROTATION_270) {
                axisX = SensorManager.AXIS_MINUS_Y;
                axisY = SensorManager.AXIS_X;
            }
            SensorManager.remapCoordinateSystem(rotMatrix, axisX, axisY, remappedMatrix);
            // Vector cenital (+Z mundial) expresado en coordenadas de pantalla sin bloqueo de cardán (gimbal lock) a 90 grados
            double upX = remappedMatrix[6];
            double upY = remappedMatrix[7];
            double upZ = remappedMatrix[8];
            imuBetaDeg = Math.toDegrees(Math.atan2(upY, upZ));
            imuGammaDeg = Math.toDegrees(Math.atan2(-upX, Math.hypot(upY, upZ)));
            imuActive = true;
        } else if (activeSensorType == Sensor.TYPE_ACCELEROMETER && event.values.length >= 3) {
            double ax = event.values[0];
            double ay = event.values[1];
            double az = event.values[2];
            double sx = ax, sy = ay;
            if (rot == Surface.ROTATION_90) {
                sx = -ay;
                sy = ax;
            } else if (rot == Surface.ROTATION_180) {
                sx = -ax;
                sy = -ay;
            } else if (rot == Surface.ROTATION_270) {
                sx = ay;
                sy = -ax;
            }
            double mag = Math.sqrt(sx * sx + sy * sy + az * az);
            if (mag > 1.0) {
                imuBetaDeg = Math.toDegrees(Math.atan2(sy, az));
                imuGammaDeg = Math.toDegrees(Math.atan2(-sx, Math.hypot(sy, az)));
                imuActive = true;
            }
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            setupEdgeToEdgeFullscreen();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        attachNativeSensorBridge();
        if (sensorManager != null && activeMotionSensor != null) {
            try {
                sensorManager.registerListener(this, activeMotionSensor, SensorManager.SENSOR_DELAY_GAME);
            } catch (Throwable ignored) {}
        }
        setupEdgeToEdgeFullscreen();
    }

    @Override
    public void onPause() {
        if (sensorManager != null) {
            try {
                sensorManager.unregisterListener(this);
            } catch (Throwable ignored) {}
        }
        super.onPause();
    }

    @Override
    public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setupEdgeToEdgeFullscreen();
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        setupEdgeToEdgeFullscreen();
    }

    private void setupEdgeToEdgeFullscreen() {
        Window window = getWindow();
        if (window == null) return;

        // Render behind display cutouts (camera notches and punch holes on Android 9+ / P+)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams params = window.getAttributes();
            params.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(params);
        }

        // Fullscreen and Keep Screen On flags
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        window.clearFlags(WindowManager.LayoutParams.FLAG_FORCE_NOT_FULLSCREEN);

        // Completely transparent system status and navigation bars
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);

        // Disable decor fits so webview spans behind all system bars
        WindowCompat.setDecorFitsSystemWindows(window, false);

        View decorView = window.getDecorView();
        if (decorView != null) {
            // Modern API: Hide all system bars (status bar + navigation bar)
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decorView);
            if (controller != null) {
                controller.hide(WindowInsetsCompat.Type.systemBars());
                controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }

            // Legacy fallback for maximum compatibility across all Android versions
            decorView.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            );

            // Re-hide system bars automatically if user swipes or system attempts to show them
            decorView.setOnSystemUiVisibilityChangeListener(visibility -> {
                if ((visibility & View.SYSTEM_UI_FLAG_FULLSCREEN) == 0) {
                    WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(window, decorView);
                    if (ctrl != null) {
                        ctrl.hide(WindowInsetsCompat.Type.systemBars());
                    }
                    decorView.setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    );
                }
            });
        }

        // Ensure Capacitor WebView also does not fit system windows
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().setFitsSystemWindows(false);
            }
        } catch (Throwable ignored) {}
    }
}
