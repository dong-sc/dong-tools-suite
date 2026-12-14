// PDF Unlock 用的最小 zip 讀寫（瀏覽器與 Node 共用，不依賴外部套件）。
// 讀：支援 stored / deflate、UTF-8 與 Big5 檔名；跳過資料夾與 macOS 的 __MACOSX、._ 檔。
// 寫：一律 stored（PDF 本身已壓縮），檔名用 UTF-8。不支援 ZIP64 與加密的 zip。
"use strict";

var CRC_TABLE = (function () {
  var t = new Uint32Array(256);
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  var c = 0xffffffff;
  for (var i = 0; i < bytes.length; i++)
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function decodeZipName(bytes, utf8Flag) {
  if (utf8Flag) return new TextDecoder("utf-8").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (e) {
    try {
      return new TextDecoder("big5").decode(bytes);
    } catch (e2) {
      return new TextDecoder("utf-8").decode(bytes);
    }
  }
}

async function inflateRaw(bytes) {
  var stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function isJunkPath(path) {
  return (
    /(^|\/)__MACOSX\//.test(path) ||
    /(^|\/)\._/.test(path) ||
    /(^|\/)\.DS_Store$/.test(path)
  );
}

// 回傳 [{ path, bytes }]，或 { path, error } 表示這個項目讀不出來。
async function readZip(buf) {
  var u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  var eocd = -1;
  for (var i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 65535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("不是有效的 zip 檔");
  var count = dv.getUint16(eocd + 10, true);
  var cdOffset = dv.getUint32(eocd + 16, true);
  if (count === 0xffff || cdOffset === 0xffffffff)
    throw new Error("不支援 ZIP64（超大型 zip）");
  var out = [];
  var p = cdOffset;
  for (var n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("zip 目錄損壞");
    var flags = dv.getUint16(p + 8, true);
    var method = dv.getUint16(p + 10, true);
    var dosTime = dv.getUint16(p + 12, true);
    var dosDate = dv.getUint16(p + 14, true);
    var compSize = dv.getUint32(p + 20, true);
    var nameLen = dv.getUint16(p + 28, true);
    var extraLen = dv.getUint16(p + 30, true);
    var commentLen = dv.getUint16(p + 32, true);
    var local = dv.getUint32(p + 42, true);
    var path = decodeZipName(
      u8.subarray(p + 46, p + 46 + nameLen),
      flags & 0x800,
    );
    p += 46 + nameLen + extraLen + commentLen;
    if (path.endsWith("/") || isJunkPath(path)) continue;
    var date = dosDate
      ? new Date(
          1980 + (dosDate >> 9),
          ((dosDate >> 5) & 15) - 1,
          dosDate & 31,
          (dosTime >> 11) & 31,
          (dosTime >> 5) & 63,
        )
      : null;
    if (flags & 1) {
      out.push({ path: path, error: "zip 本身有加密，請先用壓縮軟體解開" });
      continue;
    }
    var start =
      local +
      30 +
      dv.getUint16(local + 26, true) +
      dv.getUint16(local + 28, true);
    var data = u8.subarray(start, start + compSize);
    try {
      if (method === 0)
        out.push({ path: path, bytes: data.slice(), date: date });
      else if (method === 8)
        out.push({ path: path, bytes: await inflateRaw(data), date: date });
      else
        out.push({ path: path, error: "不支援的壓縮方式（" + method + "）" });
    } catch (e) {
      out.push({ path: path, error: "解壓失敗" });
    }
  }
  return out;
}

function dosDateTime(d) {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date:
      ((Math.max(1980, d.getFullYear()) - 1980) << 9) |
      ((d.getMonth() + 1) << 5) |
      d.getDate(),
  };
}

// files: [{ path, bytes }] → Uint8Array（stored zip）
function makeZip(files, now) {
  var enc = new TextEncoder();
  var dt = dosDateTime(now || new Date());
  var locals = [];
  var centrals = [];
  var offset = 0;
  files.forEach(function (f) {
    var name = enc.encode(f.path);
    var crc = crc32(f.bytes);
    var size = f.bytes.length;
    var lh = new Uint8Array(30 + name.length);
    var lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dt.time, true);
    lv.setUint16(12, dt.date, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, name.length, true);
    lh.set(name, 30);
    var ch = new Uint8Array(46 + name.length);
    var cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x800, true);
    cv.setUint16(12, dt.time, true);
    cv.setUint16(14, dt.date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    ch.set(name, 46);
    locals.push(lh, f.bytes);
    centrals.push(ch);
    offset += lh.length + size;
  });
  var cdSize = centrals.reduce(function (s, c) {
    return s + c.length;
  }, 0);
  var end = new Uint8Array(22);
  var ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  var parts = locals.concat(centrals, [end]);
  var total = parts.reduce(function (s, x) {
    return s + x.length;
  }, 0);
  var out = new Uint8Array(total);
  var at = 0;
  parts.forEach(function (x) {
    out.set(x, at);
    at += x.length;
  });
  return out;
}
