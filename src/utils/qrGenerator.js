const QRCode = require("qrcode");

const generateQR = async (tagId) => {
  try {
    // Generate QR code as base64 data URL
    const qrBase64 = await QRCode.toDataURL(tagId, {
      width: 300,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    });
    return qrBase64;
  } catch (error) {
    throw new Error("Failed to generate QR code");
  }
};

module.exports = { generateQR };
