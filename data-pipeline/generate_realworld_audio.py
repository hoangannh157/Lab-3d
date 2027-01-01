import asyncio
import json
from pathlib import Path
import edge_tts

VOICE = "vi-VN-HoaiMyNeural"
RATE = "-4%"
OUT_ROOT = Path(r"d:\labx-3d\web-app\public\audio\realworld")

# 20 bài thực tế (10 Hóa học + 10 Vật lí), mỗi bài 3 đoạn ngắn gọn, tự nhiên cho học sinh THCS
LESSONS = {
    # ==================== 10 HÓA HỌC ====================
    "soil_liming": {
        "step1_intro": "Đất ruộng bị chua có độ pH thấp khoảng 4,0 khiến rễ lúa khó hút dinh dưỡng, lá vàng rũ xuống.",
        "step2_mechanism": "Khi rắc vôi tôi canxi hiđroxit, phản ứng trung hòa làm giảm acid và đưa pH đất lên mức lý tưởng 6,8 để cây lúa xanh tốt.",
        "step3_challenge": "Đến lượt em thực hành! Hãy rắc từng liều vôi vừa đủ để đưa pH đất vào vùng xanh lý tưởng từ 6,0 đến 7,8 nhé.",
    },
    "kettle_descaling_acid_rain": {
        "step1_intro": "Đáy ấm đun nước lâu ngày bám lớp cặn trắng đá vôi làm tốn điện, còn tượng đá ngoài trời lại dễ bị mưa acid ăn mòn.",
        "step2_mechanism": "Khi rót giấm ăn chứa acid axetic vào ấm, cặn canxi cacbonat tan dần thành muối tan và sủi bọt khí CO2 trả lại đáy ấm sáng bóng.",
        "step3_challenge": "Đến lượt em thực hành! Hãy rót giấm ăn nhiều lần để tẩy sạch 100 phần trăm cặn vôi trong ấm siêu tốc.",
    },
    "baking_fire_extinguisher": {
        "step1_intro": "Vì sao bánh bông lan nướng trong lò lại nở xốp mềm, và bình chữa cháy CO2 dập tắt được lửa nhanh đến vậy?",
        "step2_mechanism": "Baking soda phân hủy và tác dụng với acid tạo nhiều túi khí CO2 đẩy bột bánh nở phồng; khí CO2 nặng hơn không khí nên bao phủ dập tắt lửa.",
        "step3_challenge": "Đến lượt em thực hành! Hãy tăng nhiệt nướng cho bánh nở tối đa hoặc thử bóp cò bình CO2 dập tắt hoàn toàn đám cháy.",
    },
    "rust_removal": {
        "step1_intro": "Chiếc cờ lê sắt để lâu ngoài không khí ẩm bị phủ lớp gỉ màu nâu đỏ của oxit sắt ba.",
        "step2_mechanism": "Nhúng cờ lê vào bể dung dịch acid, lớp gỉ oxit sắt phản ứng tạo muối sắt tan màu vàng nâu, giúp kim loại sáng bóng trở lại.",
        "step3_challenge": "Đến lượt em thực hành! Hãy nhúng cờ lê vào bể tẩy gỉ rồi nhấc lên rửa sạch để hoàn tất.",
    },
    "bordeaux_fungicide": {
        "step1_intro": "Lá cây trồng thường bị nấm mốc gây hại trong mùa mưa ẩm. Nông dân dùng dung dịch Boóc đô để bảo vệ lá.",
        "step2_mechanism": "Khi pha đồng hai sunfat với nước vôi tôi an toàn, tạo ra kết tủa xanh lam mịn bám đều trên mặt lá ngăn nấm bệnh. Lưu ý tuyệt đối không dùng NaOH.",
        "step3_challenge": "Đến lượt em thực hành! Hãy pha hỗn hợp đồng hai sunfat với vôi tôi rồi phun phủ đều lên lá cây.",
    },
    "silver_mirror_thermos": {
        "step1_intro": "Bên trong ruột phích giữ nhiệt có lớp tráng sáng bóng như gương giúp phản xạ nhiệt, giữ nước nóng suốt nhiều giờ.",
        "step2_mechanism": "Khi đun cách thủy dung dịch glucozơ với thuốc thử Tollens, kim loại bạc được tạo ra và bám thành lớp gương sáng lên thành thủy tinh.",
        "step3_challenge": "Đến lượt em thực hành! Hãy bấm đun cách thủy cho đến khi lớp gương bạc phủ kín 100 phần trăm ruột phích.",
    },
    "starch_food_test": {
        "step1_intro": "Làm sao nhận biết nhanh loại thực phẩm nào trong bữa ăn hằng ngày chứa nhiều tinh bột?",
        "step2_mechanism": "Nhỏ dung dịch iốt màu nâu vàng lên thực phẩm: nếu có tinh bột như khoai tây hay cơm trắng sẽ lập tức chuyển sang màu xanh tím đậm.",
        "step3_challenge": "Đến lượt em thực hành! Hãy chọn lần lượt các mẫu thực phẩm và nhỏ giọt iốt để tìm ra mẫu chứa tinh bột.",
    },
    "wound_h2o2_catalase": {
        "step1_intro": "Khi rửa vết trầy xước nhỏ bằng oxy già y tế, ta thấy bọt trắng sủi lên rất mạnh nhưng trên mặt bàn sạch thì không.",
        "step2_mechanism": "Trong tế bào vết thương có enzim catalaza đóng vai trò chất xúc tác, đẩy nhanh sự phân hủy oxy già thành nước và khí oxy sủi bọt.",
        "step3_challenge": "Đến lượt em thực hành! Hãy bấm nhỏ oxy già lên cả hai bề mặt để so sánh tốc độ sủi bọt khí oxy.",
    },
    "sour_soup_cookware": {
        "step1_intro": "Khi nấu canh chua hay kho đồ có giấm, chọn sai chất liệu nồi có thể làm món ăn có vị kim loại và hỏng nồi.",
        "step2_mechanism": "Nhôm và sắt đứng trước hiđrô nên bị acid ăn mòn sinh bọt khí hiđrô. Nồi thủy tinh hoặc gốm sứ trơ với acid loãng giúp giữ trọn hương vị an toàn.",
        "step3_challenge": "Đến lượt em thực hành! Hãy đổ canh chua vào cả ba dụng cụ nấu để quan sát trực tiếp sự ăn mòn kim loại.",
    },
    "oil_water_filtration": {
        "step1_intro": "Dầu ăn rơi vào nước nổi thành lớp riêng, còn nước sông đục lại chứa nhiều cát và bùn đất lơ lửng.",
        "step2_mechanism": "Ta dùng phễu chiết để tách hai chất lỏng không tan khác khối lượng riêng, và dùng cột lọc nhiều tầng sỏi cát than để làm trong nước đục.",
        "step3_challenge": "Đến lượt em thực hành! Hãy mở van phễu chiết tách sạch lớp nước hoặc đổ nước đục qua cột lọc để thu nước trong.",
    },
    # ==================== 10 VẬT LÍ ====================
    "market_hanging_scale": {
        "step1_intro": "Chiếc cân móc treo ngoài chợ đo được khối lượng thực phẩm nhờ độ giãn của lò xo bên trong thân cân.",
        "step2_mechanism": "Trọng lượng P bằng mười lần khối lượng m kéo lò xo dãn dài tỉ lệ thuận làm kim chỉ vạch. Treo quá giới hạn đo sẽ làm hỏng lò xo.",
        "step3_challenge": "Đến lượt em thực hành! Hãy treo thử các món hàng lên cân sao cho tổng khối lượng lớn hơn 1 kilôgam nhưng không bị quá tải.",
    },
    "motorbike_shock_absorber": {
        "step1_intro": "Khi xe máy đi qua gờ giảm tốc, bộ giảm xóc lò xo giúp người ngồi trên xe êm ái hơn rất nhiều.",
        "step2_mechanism": "Gờ giảm tốc ép lò xo nén lại để hấp thụ xung lực rồi đàn hồi trở về. Chở càng nặng, lò xo nén càng sâu và dễ bị kịch khung.",
        "step3_challenge": "Đến lượt em thực hành! Hãy thay đổi mức tải trọng và bấm chạy qua gờ giảm tốc để so sánh độ nén lò xo phuộc.",
    },
    "submarine_periscope": {
        "step1_intro": "Tàu ngầm ẩn mình dưới mặt nước vẫn quan sát được tàu thuyền phía trên nhờ kính tiềm vọng hình chữ Z.",
        "step2_mechanism": "Hai gương phẳng đặt song song nghiêng đúng 45 độ làm tia sáng đỏ phản xạ hai lần theo định luật góc phản xạ bằng góc tới, đi thẳng vào mắt.",
        "step3_challenge": "Đến lượt em thực hành! Hãy kéo thanh trượt chỉnh đúng góc gương về 45 độ để tia sáng truyền trọn tới mắt quan sát.",
    },
    "car_blind_spot_mirror": {
        "step1_intro": "Nhiều vụ va chạm khi chuyển làn xảy ra vì xe máy chạy lọt vào vùng điểm mù của gương chiếu hậu ô tô.",
        "step2_mechanism": "Ánh sáng từ xe máy phản xạ trên gương tới mắt tài xế. Nếu góc gương lệch, tia phản xạ trượt khỏi mắt khiến tài xế không nhìn thấy xe.",
        "step3_challenge": "Đến lượt em thực hành! Hãy xoay góc gương chiếu hậu sao cho tia phản xạ đỏ chiếu trúng mắt tài xế và nhìn rõ xe máy.",
    },
    "submarine_ballast": {
        "step1_intro": "Tàu ngầm vỏ thép nặng hàng trăm tấn làm thế nào để tự do lặn sâu xuống đáy biển rồi lại nổi lên mặt nước?",
        "step2_mechanism": "Khi bơm nước vào khoang dằn, trọng lượng P lớn hơn lực đẩy Ác si mét làm tàu lặn xuống. Khi đẩy khí nén xả nước ra, P nhỏ hơn lực đẩy nên tàu nổi lên.",
        "step3_challenge": "Đến lượt em thực hành! Hãy chỉnh khoang dằn để tàu ngầm giữ trạng thái lơ lửng cân bằng giữa biển khi P bằng lực đẩy Ác si mét.",
    },
    "cargo_ship_river_sea": {
        "step1_intro": "Cùng một con tàu chở hàng, vì sao khi chạy từ sông nước ngọt ra biển nước mặn thì thân tàu lại nổi cao hơn?",
        "step2_mechanism": "Nước biển mặn có khối lượng riêng 1030 kilôgam trên mét khối lớn hơn nước ngọt 1000, nên lực đẩy Ác si mét mạnh hơn giúp tàu nổi cao hơn.",
        "step3_challenge": "Đến lượt em thực hành! Hãy chất thêm container và chuyển đổi giữa nước ngọt và nước biển để quan sát vạch mớn nước an toàn.",
    },
    "dimmer_fuse_overload": {
        "step1_intro": "Đèn ngủ có núm vặn chỉnh độ sáng dimmer và một ống cầu chì nhỏ bảo vệ mạch điện khỏi quá tải.",
        "step2_mechanism": "Giảm điện trở biến trở làm cường độ dòng điện tăng khiến đèn sáng hơn. Nếu dòng vượt quá 2,2 ampe, dây cầu chì nóng chảy đứt ngay để ngắt mạch an toàn.",
        "step3_challenge": "Đến lượt em thực hành! Hãy thử giảm điện trở cho cầu chì đứt bảo vệ mạch, sau đó thay cầu chì mới và chỉnh đèn sáng an toàn.",
    },
    "home_parallel_breaker": {
        "step1_intro": "Trong nhà, đèn, quạt và ấm siêu tốc được mắc song song qua một hộp Aptomat bảo vệ quá tải.",
        "step2_mechanism": "Mắc song song giúp các thiết bị bật tắt độc lập, nhưng nếu bật đồng thời quá nhiều thiết bị công suất lớn, tổng dòng vượt 8,5 ampe làm Aptomat tự nhảy ngắt điện.",
        "step3_challenge": "Đến lượt em thực hành! Hãy tắt bớt ấm siêu tốc rồi bấm Gạt lại Aptomat để cấp điện trở lại an toàn dưới 8,5 ampe.",
    },
    "spearfishing_refraction": {
        "step1_intro": "Khi nhìn xuống hồ nước trong, ta thấy con cá ở ngay gần mặt nước nhưng đâm thẳng vào đó lại luôn bị trượt.",
        "step2_mechanism": "Ánh sáng truyền từ con cá thật qua mặt nước ra không khí bị khúc xạ xa pháp tuyến, khiến mắt thấy ảnh ảo nằm nông hơn vị trí thật của cá.",
        "step3_challenge": "Đến lượt em thực hành! Hãy chọn góc ngắm sâu hơn ảnh ảo nhìn thấy rồi bấm Thả lao để đâm trúng con cá thật.",
    },
    "magnifying_glass_myopia": {
        "step1_intro": "Kính lúp giúp phóng to gân lá nhỏ xíu, còn kính cận lại giúp học sinh cận thị nhìn rõ chữ trên bảng.",
        "step2_mechanism": "Đặt vật trong khoảng tiêu cự kính lúp cho ảnh ảo lớn hơn vật. Với mắt cận, ảnh hội tụ trước võng mạc nên cần đeo kính phân kì kéo điểm hội tụ về đúng võng mạc.",
        "step3_challenge": "Đến lượt em thực hành! Hãy chuyển sang chế độ Mắt cận thị và bấm Đeo kính phân kì để đưa điểm hội tụ về đúng võng mạc.",
    },
}


async def probe_edge_tts() -> bool:
    tmp = OUT_ROOT / "_probe.mp3"
    try:
        comm = edge_tts.Communicate("Xin chào.", voice=VOICE, rate=RATE)
        await asyncio.wait_for(comm.save(str(tmp)), timeout=8.0)
        ok = tmp.exists() and tmp.stat().st_size >= 1000
    except Exception:
        ok = False
    finally:
        if tmp.exists():
            tmp.unlink()
    return ok


async def synth_one(
    sem: asyncio.Semaphore,
    use_edge: bool,
    scenario_id: str,
    step_key: str,
    text: str,
) -> dict:
    out_dir = OUT_ROOT / scenario_id
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{step_key}.mp3"

    async with sem:
        if not out_path.exists() or out_path.stat().st_size < 1000:
            edge_ok = False
            if use_edge:
                try:
                    comm = edge_tts.Communicate(text, voice=VOICE, rate=RATE)
                    await asyncio.wait_for(comm.save(str(out_path)), timeout=10.0)
                    edge_ok = out_path.exists() and out_path.stat().st_size >= 1000
                except Exception:
                    edge_ok = False

            if not edge_ok:
                from gtts import gTTS
                await asyncio.to_thread(lambda: gTTS(text=text, lang="vi", slow=False).save(str(out_path)))

            await asyncio.sleep(0.1)

    return {
        "scenario": scenario_id,
        "step": step_key,
        "url": f"/audio/realworld/{scenario_id}/{step_key}.mp3",
        "size_bytes": out_path.stat().st_size,
        "text": text,
    }


async def main():
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    use_edge = await probe_edge_tts()
    print("TTS_ENGINE:", "edge-tts (vi-VN-HoaiMyNeural)" if use_edge else "gTTS (vi-VN fallback)")
    sem = asyncio.Semaphore(4 if not use_edge else 2)
    tasks = []
    for sid, steps in LESSONS.items():
        for step_key, text in steps.items():
            tasks.append(synth_one(sem, use_edge, sid, step_key, text))

    results = await asyncio.gather(*tasks)

    manifest = {"voice": VOICE, "rate": RATE, "scenarios": {}}
    total_bytes = 0
    for r in results:
        total_bytes += r["size_bytes"]
        manifest["scenarios"].setdefault(r["scenario"], {})[r["step"]] = {
            "url": r["url"],
            "text": r["text"],
            "size_bytes": r["size_bytes"],
        }

    manifest_path = OUT_ROOT / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"GENERATED_FILES: {len(results)}")
    print(f"TOTAL_SIZE_MB: {total_bytes / (1024 * 1024):.2f} MB")
    print(f"MANIFEST: {manifest_path}")


if __name__ == "__main__":
    asyncio.run(main())
