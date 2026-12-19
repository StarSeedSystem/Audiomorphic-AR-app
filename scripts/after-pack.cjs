const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

exports.default = async function(context) {
  if (context.electronPlatformName === 'darwin') {
    const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
    const entitlementsPath = path.resolve(__dirname, '..', 'build', 'entitlements.mac.plist');
    const helperBin = path.join(
      appPath,
      'Contents',
      'Resources',
      'app.asar.unpacked',
      'build',
      'appletd-mac-vision'
    );
    console.log(`[afterPack] Ad-hoc codesigning macOS app bundle at: ${appPath}`);
    try {
      if (fs.existsSync(helperBin)) {
        fs.chmodSync(helperBin, 0o755);
        execSync(`codesign --force --sign - --entitlements "${entitlementsPath}" "${helperBin}"`, { stdio: 'inherit' });
      }
      const entFlag = fs.existsSync(entitlementsPath) ? `--entitlements "${entitlementsPath}"` : '';
      execSync(`codesign --force --deep --sign - ${entFlag} "${appPath}"`, { stdio: 'inherit' });
      execSync(`codesign --verify --deep --strict "${appPath}"`, { stdio: 'inherit' });
      console.log(`[afterPack] ✅ Successfully ad-hoc signed and verified: ${appPath}`);
    } catch (err) {
      console.error(`[afterPack] ⚠️ Codesign error:`, err);
      throw err;
    }
  }
};
