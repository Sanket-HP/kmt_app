/**
 * Pure TypeScript implementation of TOTP (RFC 6238) and HOTP (RFC 4226)
 * zero-dependency cryptographic module for React Native / Expo environment.
 */

// Base32 decoder
function base32ToBytes(base32: string): Uint8Array {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = base32.toUpperCase().replace(/=+$/, '').replace(/[^A-Z2-7]/g, '');
  const bytes = new Uint8Array(Math.floor((cleaned.length * 5) / 8));
  let val = 0;
  let bits = 0;
  let byteIdx = 0;
  for (let i = 0; i < cleaned.length; i++) {
    const idx = alphabet.indexOf(cleaned[i]);
    if (idx === -1) continue;
    val = (val << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes[byteIdx++] = (val >>> (bits - 8)) & 255;
      bits -= 8;
      val = val & ((1 << bits) - 1); // clear processed bits to prevent overflow
    }
  }
  return bytes;
}

// SHA-1 hashing algorithm
function sha1(message: Uint8Array): Uint8Array {
  const len = message.length;
  const bitLen = len * 8;
  const paddingLen = (len % 64 < 56) ? (56 - len % 64) : (120 - len % 64);
  const padded = new Uint8Array(len + paddingLen + 8);
  padded.set(message);
  padded[len] = 0x80;

  // append length in bits as 64-bit big-endian integer
  const bitLenHigh = Math.floor(bitLen / 0x100000000);
  const bitLenLow = bitLen % 0x100000000;
  padded[padded.length - 8] = (bitLenHigh >>> 24) & 0xff;
  padded[padded.length - 7] = (bitLenHigh >>> 16) & 0xff;
  padded[padded.length - 6] = (bitLenHigh >>> 8) & 0xff;
  padded[padded.length - 5] = bitLenHigh & 0xff;
  padded[padded.length - 4] = (bitLenLow >>> 24) & 0xff;
  padded[padded.length - 3] = (bitLenLow >>> 16) & 0xff;
  padded[padded.length - 2] = (bitLenLow >>> 8) & 0xff;
  padded[padded.length - 1] = bitLenLow & 0xff;

  let h0 = 0x67452301;
  let h1 = 0xEFCDAB89;
  let h2 = 0x98BADCFE;
  let h3 = 0x10325476;
  let h4 = 0xC3D2E1F0;

  const w = new Uint32Array(80);

  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const idx = offset + i * 4;
      w[i] = (padded[idx] << 24) | (padded[idx + 1] << 16) | (padded[idx + 2] << 8) | padded[idx + 3];
    }
    
    for (let i = 16; i < 80; i++) {
      const val = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = (val << 1) | (val >>> 31);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i++) {
      let f = 0;
      let k = 0;
      if (i < 20) {
        f = (b & c) | ((~b) & d);
        k = 0x5A827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ED9EBA1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8F1BBCDC;
      } else {
        f = b ^ c ^ d;
        k = 0xCA62C1D6;
      }

      const temp = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) | 0;
      e = d;
      d = c;
      c = (b << 30) | (b >>> 2);
      b = a;
      a = temp;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }

  const result = new Uint8Array(20);
  const views = [h0, h1, h2, h3, h4];
  for (let i = 0; i < 5; i++) {
    const val = views[i];
    result[i * 4] = (val >>> 24) & 255;
    result[i * 4 + 1] = (val >>> 16) & 255;
    result[i * 4 + 2] = (val >>> 8) & 255;
    result[i * 4 + 3] = val & 255;
  }
  return result;
}

// HMAC-SHA-1
function hmacSha1(key: Uint8Array, message: Uint8Array): Uint8Array {
  let blockKey = new Uint8Array(64);
  if (key.length > 64) {
    const hashedKey = sha1(key);
    blockKey.set(hashedKey);
  } else {
    blockKey.set(key);
  }

  const oPad = new Uint8Array(64);
  const iPad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    oPad[i] = blockKey[i] ^ 0x5c;
    iPad[i] = blockKey[i] ^ 0x36;
  }

  const innerMsg = new Uint8Array(64 + message.length);
  innerMsg.set(iPad);
  innerMsg.set(message, 64);
  const innerHash = sha1(innerMsg);

  const outerMsg = new Uint8Array(64 + 20);
  outerMsg.set(oPad);
  outerMsg.set(innerHash, 64);
  return sha1(outerMsg);
}

// HOTP Generation
export function generateHOTP(secret: string, counter: number): string {
  const keyBytes = base32ToBytes(secret);
  const counterBytes = new Uint8Array(8);
  let temp = counter;
  for (let i = 7; i >= 0; i--) {
    counterBytes[i] = temp & 0xff;
    temp = Math.floor(temp / 256);
  }

  const hmacResult = hmacSha1(keyBytes, counterBytes);
  const offset = hmacResult[19] & 0xf;
  const binCode = 
    ((hmacResult[offset] & 0x7f) << 24) |
    ((hmacResult[offset + 1] & 0xff) << 16) |
    ((hmacResult[offset + 2] & 0xff) << 8) |
    (hmacResult[offset + 3] & 0xff);

  const otp = binCode % 1000000;
  return otp.toString().padStart(6, '0');
}

// TOTP Generation (Standard 30 seconds interval)
export function generateTOTP(secret: string, timeStep = 30): string {
  const counter = Math.floor(Date.now() / 1000 / timeStep);
  return generateHOTP(secret, counter);
}

// TOTP Verification with a search window (default 1 timestep tolerance)
export function verifyTOTP(secret: string, token: string, window = 1, timeStep = 30): boolean {
  const counter = Math.floor(Date.now() / 1000 / timeStep);
  for (let i = -window; i <= window; i++) {
    if (generateHOTP(secret, counter + i) === token) {
      return true;
    }
  }
  return false;
}

// Generate random Base32 Secret Key (usually 16 chars)
export function generateSecret(length = 16): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let result = '';
  for (let i = 0; i < length; i++) {
    const rand = Math.floor(Math.random() * alphabet.length);
    result += alphabet[rand];
  }
  return result;
}

// Simple symmetric encryption to store secret securely in user profile
const ENCRYPTION_SALT = 'KMTConnectMfaSecureSalt';

export function encryptSecret(secret: string, key: string): string {
  const fullKey = key + ENCRYPTION_SALT;
  let result = '';
  for (let i = 0; i < secret.length; i++) {
    const secretChar = secret.charCodeAt(i);
    const keyChar = fullKey.charCodeAt(i % fullKey.length);
    const encryptedChar = secretChar ^ keyChar;
    result += encryptedChar.toString(16).padStart(2, '0');
  }
  return result;
}

export function decryptSecret(encryptedHex: string, key: string): string {
  const fullKey = key + ENCRYPTION_SALT;
  let result = '';
  for (let i = 0; i < encryptedHex.length; i += 2) {
    const hexByte = encryptedHex.substr(i, 2);
    const encryptedChar = parseInt(hexByte, 16);
    const keyChar = fullKey.charCodeAt((i / 2) % fullKey.length);
    const decryptedChar = encryptedChar ^ keyChar;
    result += String.fromCharCode(decryptedChar);
  }
  return result;
}
