/**
 * Storage Service
 * Uses local disk in dev, S3 in production when AWS keys are present.
 */

const path = require('path');

function isS3Mode() {
  return !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_S3_BUCKET);
}

/**
 * Store a file (already written to disk by Multer) and return its public URL.
 * In S3 mode, uploads to S3 and returns the S3 URL.
 * In local mode, returns the local server URL.
 */
exports.store = async (file, req) => {
  if (isS3Mode()) {
    const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
    const fs = require('fs');

    const s3 = new S3Client({
      region: process.env.AWS_REGION || 'ap-south-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });

    const fileContent = fs.readFileSync(file.path);
    const key = `uploads/${file.filename}`;

    await s3.send(new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET,
      Key: key,
      Body: fileContent,
      ContentType: file.mimetype,
      ACL: 'public-read',
    }));

    // Clean up local temp file
    fs.unlinkSync(file.path);

    return `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION || 'ap-south-1'}.amazonaws.com/${key}`;
  }

  // Local storage
  const base = process.env.API_BASE_URL ||
    `${req.protocol}://${req.get('host')}`;
  return `${base}/uploads/${file.filename}`;
};
