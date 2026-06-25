const fs = require('fs');
const path = require('path');

const projectRoot = path.join(__dirname, '..');
const assetsDir = path.join(projectRoot, 'assets');
const logoPath = path.join(assetsDir, 'KMT_Logo.png');

// Target paths required by Expo
const targets = [
  'icon.png',
  'favicon.png',
  'adaptive-icon.png',
  'android-icon-foreground.png',
  'android-icon-background.png', // fallback
  'android-icon-monochrome.png', // fallback
  'splash.png'
];

console.log('--- KMT Connect Asset Copy Utility ---');

if (!fs.existsSync(logoPath)) {
  console.error(`Error: Master logo not found at ${logoPath}`);
  process.exit(1);
}

try {
  targets.forEach((target) => {
    const targetPath = path.join(assetsDir, target);
    fs.copyFileSync(logoPath, targetPath);
    console.log(`Successfully generated asset: assets/${target}`);
  });
  console.log('Asset generation completed successfully.');
} catch (error) {
  console.error('Failed to copy assets:', error);
  process.exit(1);
}
