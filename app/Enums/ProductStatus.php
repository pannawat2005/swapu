<?php

namespace App\Enums;

enum ProductStatus: string
{
    case Available = 'available'; // ว่าง
    case Pending = 'pending';     // กำลังทำรายการ
    case Closed = 'closed';       // ขายแล้ว / ปล่อยเช่าแล้ว
}
