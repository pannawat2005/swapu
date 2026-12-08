<?php

// ============================================================================
// ไฟล์: swapu-api/app/Enums/ProductCondition.php
// หน้าที่: รายการ "สภาพสินค้า" ที่เลือกได้ (ต้องตรงกับ CONDITIONS ใน swapu-web/src/utils.js)
// ============================================================================

namespace App\Enums; // ที่อยู่ของคลาส

// enum = ชุดค่าคงที่ ค่าในวงเล็บคือค่าที่เก็บในฐานข้อมูล
enum ProductCondition: string
{
    case New = 'new';          // ใหม่ ยังไม่เคยใช้
    case LikeNew = 'like_new'; // เหมือนใหม่
    case Good = 'good';        // สภาพดี
    case Fair = 'fair';        // พอใช้
    case Worn = 'worn';        // มีร่องรอยการใช้งานมาก
}
