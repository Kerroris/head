'use strict';

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const rootDir = path.resolve(__dirname, '..');
const assetsDir = path.join(rootDir, 'assets');
const publicAssetsDir = path.join(rootDir, 'public', 'assets');
const publicTracksDir = path.join(publicAssetsDir, 'tracks');

const jobs = [
  {
    input: path.join(assetsDir, 'card-art.png'),
    output: path.join(publicAssetsDir, 'card-art.webp'),
    width: 1400,
    quality: 82,
  },
  {
    input: path.join(assetsDir, 'Circuitos', 'Monaco.jpg'),
    output: path.join(publicTracksDir, 'monaco.webp'),
    width: 1400,
    quality: 80,
  },
  {
    input: path.join(assetsDir, 'Circuitos', 'Suzuka.jpg'),
    output: path.join(publicTracksDir, 'suzuka.webp'),
    width: 1400,
    quality: 80,
  },
  {
    input: path.join(assetsDir, 'Circuitos', 'Knockhill.jpg'),
    output: path.join(publicTracksDir, 'knockhill.webp'),
    width: 1400,
    quality: 80,
  },
  {
    input: path.join(assetsDir, 'Circuitos', 'Montjuic_Heat_V3_CMYK_Final_proof.jpg'),
    output: path.join(publicTracksDir, 'montjuic.webp'),
    width: 1400,
    quality: 80,
  },
  {
    input: path.join(assetsDir, 'Circuitos', 'Nurburgring_SUD_HEAT_117x78_cm_V4_.jpg'),
    output: path.join(publicTracksDir, 'nurburgring.webp'),
    width: 1400,
    quality: 80,
  },
];

async function run() {
  fs.mkdirSync(publicTracksDir, { recursive: true });

  for (const job of jobs) {
    if (!fs.existsSync(job.input)) {
      throw new Error(`Missing source asset: ${path.relative(rootDir, job.input)}`);
    }

    await sharp(job.input, { limitInputPixels: false })
      .toColorspace('srgb')
      .resize({ width: job.width, withoutEnlargement: true })
      .webp({ quality: job.quality })
      .toFile(job.output);

    const stats = fs.statSync(job.output);
    const kb = (stats.size / 1024).toFixed(1);
    console.log(`${path.relative(rootDir, job.output)} -> ${kb} KB`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
