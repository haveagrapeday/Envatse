import type { Product } from "./i18n";

/** Mock product catalog of common Thai household packages. */
export const PRODUCTS: Product[] = [
  {
    id: "water-bottle",
    emoji: "🧴",
    name: { en: "Drinking Water Bottle 1.5 L", th: "ขวดน้ำดื่ม 1.5 ลิตร" },
    brand: { en: "The Water Of Life", th: "เดอะ วอเตอร์ ออฟ ไลฟ์" },
    parts: [
      { part: { en: "Bottle", th: "ตัวขวด" }, bin: "recyclable" },
      { part: { en: "Cap", th: "ฝาขวด" }, bin: "recyclable" },
      { part: { en: "Label", th: "ฉลาก" }, bin: "general" },
    ],
    tip: { en: "Empty and rinse the bottle before recycling.", th: "เทน้ำออกและล้างขวดก่อนแยกขยะ" },
    co2g: 20,
    xp: 10,
  },
  {
    id: "shampoo",
    emoji: "🧼",
    name: { en: "Shampoo Bottle", th: "ขวดแชมพู" },
    brand: { en: "Blossom Care", th: "บลอสซั่ม แคร์" },
    parts: [
      { part: { en: "Bottle", th: "ตัวขวด" }, bin: "recyclable" },
      { part: { en: "Pump", th: "ปั๊ม" }, bin: "general" },
    ],
    tip: { en: "Rinse the bottle and separate the pump cap.", th: "ล้างขวดและแยกฝาปั๊มออกก่อนทิ้ง" },
    co2g: 25,
    xp: 10,
  },
  {
    id: "mask-pack",
    emoji: "😷",
    name: { en: "Civilian Mask 5 Pack", th: "ชุดหน้ากากอนามัย 5 ชิ้น" },
    brand: { en: "SafeBreath", th: "เซฟเบรท" },
    parts: [
      { part: { en: "Masks", th: "หน้ากาก" }, bin: "general" },
      { part: { en: "Paper box", th: "กล่องกระดาษ" }, bin: "recyclable" },
    ],
    tip: { en: "Cut the ear loops and put used masks in general waste.", th: "ตัดสายรัดออก และทิ้งหน้ากากที่ใช้แล้วในขยะทั่วไป" },
    co2g: 6,
    xp: 10,
  },
  {
    id: "snack-wrapper",
    emoji: "🍟",
    name: { en: "Snack Wrapper", th: "ซอบบรรจุขนม" },
    brand: { en: "Crispy Joy", th: "คริสปี้ จอย" },
    parts: [{ part: { en: "Wrapper", th: "ซองบรรจุภัณฑ์" }, bin: "general" }],
    tip: { en: "Mixed foil wrappers cannot be recycled — general waste.", th: "ซองฟอยล์ผสมรีไซเคิลไม่ได้ ให้ทิ้งขยะทั่วไป" },
    co2g: 8,
    xp: 10,
  },
  {
    id: "cardboard",
    emoji: "📦",
    name: { en: "Delivery Box", th: "กล่องพัสดุ" },
    brand: { en: "SwiftShip", th: "สวิฟต์ชิป" },
    parts: [
      { part: { en: "Cardboard", th: "กล่องกระดาษ" }, bin: "recyclable" },
      { part: { en: "Tape", th: "เทปกาว" }, bin: "general" },
    ],
    tip: { en: "Flatten the box and remove tape before recycling.", th: "ม้วนแบนกล่องและลอกเทปออกก่อนรีไซเคิล" },
    co2g: 60,
    xp: 10,
  },
  {
    id: "coffee-cup",
    emoji: "🥤",
    name: { en: "Paper Coffee Cup", th: "แก้วกาแฟกระดาษ" },
    brand: { en: "Bean Lane", th: "บีน เลน" },
    parts: [
      { part: { en: "Cup", th: "ตัวแก้ว" }, bin: "general" },
      { part: { en: "Lid", th: "ฝาแก้ว" }, bin: "recyclable" },
    ],
    tip: { en: "The plastic-lined cup goes to general waste; the lid can be recycled.", th: "แก้วเคลือบพลาสติกทิ้งขยะทั่วไป ส่วนฝารีไซเคิลได้" },
    co2g: 12,
    xp: 10,
  },
  {
    id: "glass-jar",
    emoji: "🫙",
    name: { en: "Glass Jam Jar", th: "ขวดแยมแก้ว" },
    brand: { en: "Sweet Farm", th: "สวีท ฟาร์ม" },
    parts: [
      { part: { en: "Glass jar", th: "ขวดแก้ว" }, bin: "recyclable" },
      { part: { en: "Metal lid", th: "ฝาโลหะ" }, bin: "recyclable" },
    ],
    tip: { en: "Rinse out the jam and keep lid and jar together.", th: "ล้างแยมออก และเก็บฝากับขวดไว้ด้วยกัน" },
    co2g: 35,
    xp: 10,
  },
  {
    id: "battery",
    emoji: "🔋",
    name: { en: "AA Battery", th: "ถ่าน AA" },
    brand: { en: "PowerLine", th: "พาวเวอร์ไลน์" },
    parts: [{ part: { en: "Battery", th: "ถ่านไฟฉาย" }, bin: "hazardous" }],
    tip: { en: "Batteries must go to a hazardous drop-off point, never general waste.", th: "ถ่านต้องนำไปจุดรับขยะอันตรายเท่านั้น ห้ามทิ้งขยะทั่วไป" },
    co2g: 5,
    xp: 10,
  },
  {
    id: "airpods-case",
    emoji: "🎧",
    name: { en: "Earbuds Charging Case", th: "กล่องชาร์จหูฟัง" },
    brand: { en: "AirTune Pro", th: "แอร์ทูน โปร" },
    parts: [{ part: { en: "Case", th: "กล่อง" }, bin: "recyclable" }],
    tip: { en: "Hard plastic cases are recyclable — remove cables first.", th: "กล่องพลาสติกแข็งรีไซเคิลได้ โดยถอดสายออกก่อน" },
    co2g: 12,
    xp: 10,
  },
  {
    id: "banana",
    emoji: "🍌",
    name: { en: "Banana Peel", th: "เปลือกกล้วย" },
    brand: { en: "Fresh Market", th: "เฟรช มาร์เก็ต" },
    parts: [{ part: { en: "Peel", th: "เปลือก" }, bin: "food" }],
    tip: { en: "Food scraps become compost, not waste.", th: "เศษอาหารกลายเป็นปุ๋ยหมัก ไม่ใช่ขยะ" },
    co2g: 3,
    xp: 10,
  },
];

export function productById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

/** Deterministic pseudo-product for a scanned barcode number. */
export function productForBarcode(barcode: string): Product {
  let hash = 0;
  for (let i = 0; i < barcode.length; i++) {
    hash = (hash * 31 + barcode.charCodeAt(i)) >>> 0;
  }
  const product = PRODUCTS[hash % PRODUCTS.length];
  if (!product) throw new Error("Product catalog is empty.");
  return product;
}
