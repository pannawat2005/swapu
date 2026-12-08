@php
    // โลโก้: ตอนส่งจริงแนบแบบ inline (CID) ตอนพรีวิว (render() ไม่มี $message) ใช้ data URI
    $logo = isset($message)
        ? $message->embed($logoPath)
        : 'data:image/png;base64,'.base64_encode(file_get_contents($logoPath));
    $b = $brand;
    // ข้อความไทย: ตัดบรรทัดได้เฉพาะตรง &#8203; ที่แทรกไว้ระหว่างคำ (ThaiText::wrap)
    $wb = 'word-break:keep-all;line-break:strict;';
    $font = "'Leelawadee UI','Noto Sans Thai','Sarabun','Segoe UI',Tahoma,Arial,sans-serif";
@endphp
<!DOCTYPE html>
<html lang="th" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>รหัสยืนยัน SwapU</title>
<!--[if mso]><style>table,td,span,p,h1{font-family:Tahoma,Arial,sans-serif !important;}</style><![endif]-->
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table { mso-table-lspace: 0; mso-table-rspace: 0; }
  img { border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
  /* ห้าม iOS / Gmail แปลงอีเมล เวลา วันที่ เป็นลิงก์สีฟ้า */
  a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; font-size: inherit !important; font-family: inherit !important; font-weight: inherit !important; line-height: inherit !important; }
  u + .body a { color: inherit; text-decoration: none; font-size: inherit; font-family: inherit; font-weight: inherit; line-height: inherit; }
  .nolink a { color: inherit !important; text-decoration: none !important; }

  @media (max-width: 480px) {
    .outer { padding: 12px !important; }
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .h1 { font-size: 21px !important; }
    .code { font-size: 32px !important; letter-spacing: 8px !important; }
    .code-box { padding: 16px 12px 16px 20px !important; }
    /* รายละเอียดคำขอ: label อยู่บน value */
    .kv-l, .kv-v { display: block !important; width: auto !important; }
    .kv-l { padding-bottom: 0 !important; }
    .kv-v { padding-top: 2px !important; }
  }

  @media (prefers-color-scheme: dark) {
    .bg { background: {{ $b['dark_bg'] }} !important; }
    .card { background: {{ $b['dark_card'] }} !important; border-color: {{ $b['dark_line'] }} !important; }
    .ink { color: {{ $b['dark_ink'] }} !important; }
    .muted { color: {{ $b['dark_muted'] }} !important; }
    .eyebrow, .link { color: {{ $b['dark_primary_text'] }} !important; }
    /* กล่องรหัส: พื้นม่วงเข้ม ตัวเลขสีอ่อน (คอนทราสต์ ~11:1) */
    .code-box { background: #1d1846 !important; border-color: #4c3fa8 !important; }
    .code { color: #ede9fe !important; }
    .meta { background: #0f152c !important; border-color: {{ $b['dark_line'] }} !important; }
    .warn { background: #2a230b !important; border-color: #6b5a12 !important; color: #fde68a !important; }
  }
  /* Outlook.com / แอป Outlook โหมดมืด */
  [data-ogsc] .card { background: {{ $b['dark_card'] }} !important; }
  [data-ogsc] .ink { color: {{ $b['dark_ink'] }} !important; }
  [data-ogsc] .muted { color: {{ $b['dark_muted'] }} !important; }
  [data-ogsc] .code { color: #ede9fe !important; }
  [data-ogsb] .code-box { background: #1d1846 !important; }
</style>
</head>
{{-- table layout + inline CSS: Gmail/Outlook ไม่รองรับ CSS ภายนอก, flex, grid หรือ SVG --}}
<body class="body bg" style="margin:0;padding:0;background:{{ $b['bg'] }};">
{{-- ข้อความตัวอย่างในรายการกล่องจดหมาย (ซ่อนในตัวอีเมล) --}}
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:{{ $b['bg'] }};">
  รหัสของคุณคือ {{ $code }} ใช้ได้ {{ $minutes }} นาที&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
</div>

<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{{ $b['bg'] }}" style="background:{{ $b['bg'] }};">
  <tr>
    <td class="outer" align="center" style="padding:36px 16px 40px;">
      <!--[if mso]><table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;font-family:{!! $font !!};">

        {{-- แบรนด์: โลโก้ Mark จาก Brand.jsx --}}
        <tr>
          <td style="padding:0 4px 18px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="40" valign="middle" style="width:40px;"><img src="{{ $logo }}" width="40" height="40" alt="SwapU" style="display:block;width:40px;height:40px;"></td>
                <td class="ink" valign="middle" style="padding-left:8px;font-size:20px;font-weight:700;letter-spacing:-0.2px;color:{{ $b['ink'] }};">SwapU</td>
              </tr>
            </table>
          </td>
        </tr>

        {{-- การ์ดหลัก --}}
        <tr>
          <td class="card" bgcolor="#ffffff" style="background:#ffffff;border:1px solid {{ $b['line'] }};border-radius:16px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td class="px" style="padding:36px 40px 0;{{ $wb }}">
                  <p class="eyebrow" style="margin:0 0 8px;font-size:13px;font-weight:600;color:{{ $b['primary'] }};">{{ $th['eyebrow'] }}</p>
                  <h1 class="h1 ink" style="margin:0 0 10px;font-size:24px;line-height:1.35;font-weight:700;color:{{ $b['ink'] }};">{{ $th['title'] }}</h1>
                  <p class="muted" style="margin:0;font-size:15px;line-height:1.7;color:{{ $b['muted'] }};">{{ $th['lead'] }}</p>
                </td>
              </tr>

              {{-- รหัส: ตัวเลขติดกันใน element เดียว (แตะค้างคัดลอกได้ทั้งชุด) เว้นระยะด้วย letter-spacing
                   padding ซ้ายมากกว่าขวาเพื่อชดเชย letter-spacing ที่ต่อท้ายหลักสุดท้าย ให้ตัวเลขอยู่กลางจริง --}}
              <tr>
                <td class="px" style="padding:24px 40px 0;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td class="code-box" align="center" bgcolor="#f5f3ff" style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:20px 16px 20px 28px;">
                        <span class="code" style="display:inline-block;font-family:'SF Mono',ui-monospace,Menlo,Consolas,'Courier New',monospace;font-size:38px;line-height:1;font-weight:700;letter-spacing:12px;font-variant-numeric:tabular-nums;color:#4c1d95;">{{ $code }}</span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td class="px muted" align="center" style="padding:14px 40px 0;font-size:14px;line-height:1.6;color:{{ $b['muted'] }};{{ $wb }}">
                  {{ $th['expires'] }} · {{ $th['once'] }}
                </td>
              </tr>

              {{-- รายละเอียดคำขอ: จอแคบกว่า 480px label อยู่บน value --}}
              <tr>
                <td class="px" style="padding:28px 40px 0;">
                  <table role="presentation" class="meta" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f8fafc" style="background:#f8fafc;border:1px solid {{ $b['line'] }};border-radius:12px;">
                    <tr>
                      <td style="padding:14px 18px 6px;">
                        <p class="ink" style="margin:0;font-size:13px;font-weight:600;color:{{ $b['ink'] }};{{ $wb }}">{{ $th['details'] }}</p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:0 18px 14px;">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;line-height:1.6;">
                          @if ($emailHtml)
                          <tr>
                            <td class="kv-l muted" width="84" valign="top" style="width:84px;padding:4px 0;color:{{ $b['muted'] }};{{ $wb }}">{{ $th['label_email'] }}</td>
                            {{-- อีเมลแทรก &#8203; หน้า @ และ . ไม่ให้ถูกแปลงเป็นลิงก์ และให้ตัดบรรทัดตรงนั้นแทนกลางคำ --}}
                            <td class="kv-v ink nolink" valign="top" style="padding:4px 0;color:{{ $b['ink'] }};word-break:normal;overflow-wrap:anywhere;">{{ $emailHtml }}</td>
                          </tr>
                          @endif
                          <tr>
                            <td class="kv-l muted" width="84" valign="top" style="width:84px;padding:4px 0;color:{{ $b['muted'] }};{{ $wb }}">{{ $th['label_time'] }}</td>
                            <td class="kv-v ink nolink" valign="top" style="padding:4px 0;color:{{ $b['ink'] }};{{ $wb }}">{{ $th['requested'] }}</td>
                          </tr>
                          @if ($th['device'])
                          <tr>
                            <td class="kv-l muted" width="84" valign="top" style="width:84px;padding:4px 0;color:{{ $b['muted'] }};{{ $wb }}">{{ $th['label_device'] }}</td>
                            <td class="kv-v ink" valign="top" style="padding:4px 0;color:{{ $b['ink'] }};{{ $wb }}">{{ $th['device'] }}</td>
                          </tr>
                          @endif
                        </table>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              {{-- กล่องเตือน --}}
              <tr>
                <td class="px" style="padding:16px 40px 36px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td class="warn" bgcolor="#fffbeb" style="background:#fffbeb;border:1px solid #fcd34d;border-radius:12px;padding:14px 18px;font-size:13px;line-height:1.7;color:#713f12;{{ $wb }}">
                        {{ $th['warning'] }}
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        {{-- ท้ายอีเมล --}}
        <tr>
          <td class="muted" align="center" style="padding:24px 16px 0;font-size:12px;line-height:1.8;color:#64748b;{{ $wb }}">
            <a class="link" href="{{ $siteUrl }}" style="color:{{ $b['primary_text'] }};font-weight:600;text-decoration:none;">SwapU</a> · {{ $th['tagline'] }}<br>
            {{ $th['auto'] }}<br>
            © {{ $year }} SwapU
          </td>
        </tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</body>
</html>
