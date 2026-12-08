"""Đọc du-lieu/loi-thoai.json thành file am-thanh/<nhom>/<id>.mp3 (cần gói edge-tts và mạng).

Giám khảo, lỗi, điểm: giọng nữ. Thầy dạy: giọng nam. Không đổi cao độ.
Chạy lại chỉ tạo file còn thiếu; thêm --lai để tạo lại hết.
"""
import asyncio
import json
import pathlib
import sys

import edge_tts

GOC = pathlib.Path(__file__).parent
NU, NAM = 'vi-VN-HoaiMyNeural', 'vi-VN-NamMinhNeural'


def danh_sach():
    d = json.loads((GOC / 'du-lieu' / 'loi-thoai.json').read_text(encoding='utf-8'))
    for nhom, giong in (('giam_khao', NU), ('loi', NU), ('thay_day', NAM)):
        for ma, chu in d[nhom].items():
            yield nhom, ma, chu, giong
    m = d['diem']
    for n in range(m['_tu'], m['_den'] + 1):
        yield 'diem', str(n), m['_mau'].replace('{n}', str(n)), NU


async def mot(nhom, ma, chu, giong, khoa, lai):
    ra = GOC / 'am-thanh' / nhom / f'{ma}.mp3'
    if ra.exists() and ra.stat().st_size > 0 and not lai:
        return True
    ra.parent.mkdir(parents=True, exist_ok=True)
    async with khoa:
        for lan in range(5):
            try:
                await edge_tts.Communicate(chu, giong).save(str(ra))
                return True
            except Exception as e:  # mạng chập chờn: thử lại
                loi = e
                await asyncio.sleep(2 * (lan + 1))
    print('lỗi', nhom, ma, loi)
    ra.unlink(missing_ok=True)
    return False


async def main():
    khoa = asyncio.Semaphore(2)
    kq = await asyncio.gather(*(mot(*x, khoa, '--lai' in sys.argv) for x in danh_sach()))
    tong = sum(f.stat().st_size for f in (GOC / 'am-thanh').rglob('*.mp3'))
    print(f'xong {sum(kq)}/{len(kq)} file, {tong / 1048576:.1f} MB')


asyncio.run(main())
