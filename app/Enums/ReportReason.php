<?php

namespace App\Enums;

enum ReportReason: string
{
    case Fraud = 'fraud';
    case Spam = 'spam';
    case Inappropriate = 'inappropriate';
    case Misleading = 'misleading';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Fraud => 'ฉ้อโกง / หลอกลวง',
            self::Spam => 'สแปม / โฆษณา',
            self::Inappropriate => 'เนื้อหาไม่เหมาะสม',
            self::Misleading => 'ข้อมูลไม่ตรงความจริง',
            self::Other => 'อื่นๆ',
        };
    }
}
