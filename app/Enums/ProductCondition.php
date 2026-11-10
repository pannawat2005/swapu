<?php

namespace App\Enums;

enum ProductCondition: string
{
    case New = 'new';          // ใหม่ ยังไม่เคยใช้
    case LikeNew = 'like_new'; // เหมือนใหม่
    case Good = 'good';        // สภาพดี
    case Fair = 'fair';        // พอใช้
    case Worn = 'worn';        // มีร่องรอยการใช้งานมาก
}
