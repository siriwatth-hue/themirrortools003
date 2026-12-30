/**
 * Image processing utilities for Tool Profile Pictures and App Logos.
 * Imports local bundled category studio photos so cards always load fast and reliably.
 */

import cordlessPowerImg from '../assets/images/cordless_power_tools_1798513347690.jpg';
import wrenchesSetImg from '../assets/images/wrenches_set_1798513330961.jpg';
import fastenersBoltsImg from '../assets/images/fasteners_bolts_1798513330128.jpg';
import consumablesSmallImg from '../assets/images/consumables_small_1798513329104.jpg';
import safetyPpeImg from '../assets/images/safety_ppe_gear_1798513350726.jpg';
import agricultureToolsImg from '../assets/images/agriculture_tools_1798513329445.jpg';
import handToolsImg from '../assets/images/hand_tools_kit_1798513695301.jpg';
import measurementElectricalImg from '../assets/images/measurement_electrical_tools_1798513694123.jpg';
import weldingCuttingImg from '../assets/images/welding_cutting_tools_1798513693720.jpg';

export const CATEGORY_IMAGES = {
  powerCordless: cordlessPowerImg,
  wrenches: wrenchesSetImg,
  fasteners: fastenersBoltsImg,
  consumables: consumablesSmallImg,
  safety: safetyPpeImg,
  agriculture: agricultureToolsImg,
  handTools: handToolsImg,
  measurement: measurementElectricalImg,
  welding: weldingCuttingImg,
};

export const CATEGORY_PRESET_IMAGES: Record<string, string> = {
  'เครื่องมือไฟฟ้าและไร้สาย (Power & Cordless)': cordlessPowerImg,
  'ประแจและชุดขัน (Wrenches & Sockets)': wrenchesSetImg,
  'เครื่องมืองานช่างทั่วไป (Hand Tools)': CATEGORY_IMAGES.handTools,
  'น๊อต สกรู และยึดตรึง (Fasteners)': fastenersBoltsImg,
  'ของเล็กน้อยและสิ้นเปลือง (Consumables & Small Parts)': consumablesSmallImg,
  'เครื่องมือวัดและไฟฟ้า (Measurement & Electrical)': CATEGORY_IMAGES.measurement,
  'อุปกรณ์งานเชื่อมและตัด (Welding & Cutting)': CATEGORY_IMAGES.welding,
  'อุปกรณ์ความปลอดภัย (Safety & PPE)': safetyPpeImg,
  'อุปกรณ์การเกษตรและสวน (Agriculture & Garden)': agricultureToolsImg,
};

export async function compressAndConvertToBase64(
  file: File,
  maxWidth: number = 600,
  maxHeight: number = 600,
  quality: number = 0.8,
  mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg'
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context not available'));
          return;
        }

        // Draw image smoothly
        ctx.drawImage(img, 0, 0, width, height);

        // Export with requested format (PNG preserves logo transparency)
        const dataUrl =
          mimeType === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Failed to load image file'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
