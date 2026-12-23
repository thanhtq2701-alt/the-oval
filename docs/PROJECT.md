# The Oval & Fleet Council — Hồ sơ dự án

Tài liệu sống duy nhất của dự án: quyết định đã chốt, trạng thái, lịch sử, việc còn mở và lộ trình.
Cập nhật lần cuối: 23/12/2026. Bản tiếng Anh cho người ngoài dự án: `README.md` và `docs/GAME.md` (luật chơi, bảng file). Tài liệu cũ (tháng 10/2026) nằm trong `old/` — xem mục 8.

---

## 1. Sản phẩm

- **Tên game:** The Oval (giữ tên này).
- **Ý tưởng gốc:** người chơi đóng vai nhà du hành vũ trụ, ra quyết định cho sự sinh tồn của quốc gia mình. Mỗi lựa chọn phản ánh tính cách người chơi; cuối ván người chơi nhận một "biệt danh" (ending/profile) như Người bảo vệ, Nhà đầu tư tài ba… Họ muốn chơi vì được toàn quyền định đoạt vận mệnh quốc gia.
- **Hai chế độ:**
  - **Solo story** (`/`) — chơi đơn 20, 30 hoặc 40 lượt (mặc định 40), thẻ quyết định + tuyến truyện + 14 màn kết thúc; có mục "How to play" trên màn hình chính.
  - **Fleet Council** (`/world.html`) — chơi nhóm online: mỗi team là một world (1–4 người, 2–4 world), bỏ phiếu 3–4 lá, xây hành tinh, thu hoạch, thẻ đặc biệt, raid, viện trợ, hiệp ước thương mại, xếp hạng.
- **Người chơi mục tiêu:** bạn bè là học sinh Việt Nam, chưa biết gì về game → cần lời giới thiệu ban đầu. Phổ biến song song tiếng Việt và tiếng Anh (mặc định tiếng Việt, có nút English).
- **Nền tảng:** máy tính và điện thoại, qua trình duyệt web.
- **Mục tiêu bản đầu:** prototype chơi đơn hoàn chỉnh + chơi online theo team; mọi tính năng trong bản phác thảo đều chạy được.

## 2. Quyết định đã chốt

| Chủ đề | Quyết định |
|---|---|
| Ghi chú viết tay gốc | Dòng đầu khó đọc (theo tài liệu 26/10/2026 trong `old/`), game dùng mức 50 (mọi chỉ số 50, 50 vàng, 50 quặng, 3 tàu); chiến đấu + tương tác online; 3–4 lá mỗi poll; mỗi team là một world; chỉ số các lá gần bằng nhau; minh họa tàu/thế giới; tự xây quốc gia; thu hoạch (kho đồ, EXP, vàng, thẻ đặc biệt); ranking từng người — **đã làm đủ** |
| Chi tiêu chung | Mọi thứ tiêu tài nguyên chung (xây, đặt tàu, viện trợ, raid), và cả hiệp ước thương mại, là **kế hoạch đội**: Yes > No và ít nhất nửa đội đồng ý; im lặng không bị tính là phản đối, nhưng đội 3–4 người cần ít nhất 2 phiếu đồng ý |
| Hòa phiếu | Hòa tuyệt đối → lấy **trung bình hiệu ứng** các lá hòa; lệch (3–1) → theo số đông |
| Công bằng đội lớn/nhỏ | Mỗi world cùng số thẻ và cùng lượt dùng thẻ; đội nhỏ +2% sản xuất mỗi người thiếu (4% từ PR #35 tới PR #40); mục tiêu đội 4 vs đội 1 ≈ 51–52% (đạt 51%) |
| Trạm của phi công (chốt 13/12/2026) | Mỗi thế giới có 4 trạm, mỗi phi công giữ một trạm và có một hành động riêng mỗi lượt, không thêm phiếu: Kỹ sư (một công trình +50% sản lượng), Thủ kho (đổi 10 vàng và 10 quặng cho nhau), Hoa tiêu (+10% tấn công hoặc phòng thủ), Đặc sứ (+2 một chỉ số). Trạm chưa dùng khi hết bỏ phiếu thì máy tự làm, nên đội ít người hay người rớt mạng không bị thiệt. Chia tự động, trận sau đổi trạm. Thủ kho là ngoại lệ duy nhất của luật "chi tiêu chung phải bỏ phiếu" vì chỉ đổi ngang giá |
| Danh hiệu (chốt 14/12/2026) | Kết thúc đã đạt ở chơi đơn mở khóa danh hiệu cùng tên trong Fleet Council. Chỉ để trang trí, không có lợi ích trong trận. Danh sách kết thúc nằm trên máy người chơi nên server không kiểm chứng được, chấp nhận vì không ảnh hưởng trận đấu. Danh hiệu đi theo phòng và bị xóa cùng phòng, không lưu vào tài khoản |
| Thời gian | Bỏ phiếu 45 giây (30/45/75), báo cáo 12 giây |
| Từ chức (The Oval) | "Offer your resignation": Approval < 50 **lúc đề nghị** (số người chơi đang thấy) → dân chấp nhận, ván kết thúc (The Resignation); ≥ 50 → ở lại. 15 lựa chọn khác trong hồi III tuyến Revolution có lời kể là rời ghế ("Resign…", "Release them and resign", "Retire from public life", "Sign the papers and go quietly") → kết thúc ván ngay bằng The Resignation, không cần dân đồng ý (`leavesOffice`, chốt 15/11/2026). "Delegate daily command to your Deputy" (hồi III.15 tuyến Convergence, trước là "Hand over power to your Deputy") **không** kết thúc ván: chỉ giao quyền điều hành hằng ngày, câu chữ sửa cho khỏi hiểu nhầm là rời ghế. Lời kể The Resignation viết chung cho mọi lý do tự rời ghế, không gắn bối cảnh riêng (chốt 21/11/2026) |
| Phế truất trong cách mạng | Approval ≤ 0 hoặc Economy ≤ 10 trong tuyến Revolution → The Impeached |
| Chấm dứt nhiệm kỳ / kế nhiệm (chốt 15/11/2026) | **Không có kế nhiệm**: giống Fleet Council hết lượt là hết trận, ván chơi đơn kết thúc khi hết số lượt hoặc khi bị phế truất/từ chức |
| Bối cảnh (chốt 15/11/2026) | Cả hai chế độ ở cùng một bối cảnh vũ trụ. Chơi đơn: người chơi là **Commander** của một thuộc địa/trạm vũ trụ, điều hành từ **the Oval** (khoang chỉ huy); quốc gia → colony/station, nước đối thủ → rival colonies, cường quốc → the great stations, Quốc hội → Station Council, Tòa tối cao → High Tribunal, LHQ → Sector Assembly, dầu → fuel, hạt nhân → antimatter, đô la → credits; thanh "International Tension" → "Interstellar Tension". Giữ nguyên thế khó xử của từng tình huống và mọi con số |
| Nội dung = cả hai chế độ | Khi chủ dự án nói "chỉnh nội dung", hiểu là chỉnh cả chơi đơn (`data/content.js`) và Fleet Council (`data/world-content.js`) |
| Tài khoản | PIN 4–8 số (tùy chọn) giữ tên; chỉ pilot có PIN được xếp hạng mọi thời đại |
| Dữ liệu người chơi (chốt 15/11/2026) | Chỉ lưu tối thiểu: tên + PIN đã băm + xếp hạng (pilot có PIN), phòng đang chơi, **số đếm ẩn danh** (không tên/ID/IP) và **góp ý ẩn danh** (giữ 200 tin mới nhất). Từ PR #65, server giữ địa chỉ IP trong bộ nhớ khoảng một giờ để giới hạn số lần thử, không ghi vào kho lưu trữ. Trang `feedback.html#privacy` liệt kê mọi thứ được lưu; xóa dữ liệu khi có yêu cầu (chủ dự án xóa tay). Để sau: lịch sử trận/hồ sơ gắn tài khoản chỉ cho pilot có PIN, kèm nút xóa. Không làm: lưu email/số điện thoại/Zalo, công cụ phân tích bên thứ ba (Google Analytics…). Khôi phục PIN: **không làm lúc này** (chốt 15/11/2026; nếu làm sau thì dùng mã khôi phục một lần, không cần dữ liệu cá nhân). Ghi hình playtest chỉ khi đã hỏi và được đồng ý. Thêm dữ liệu mới → cập nhật trang `feedback.html#privacy` |
| Hạ tầng | Miễn phí: Render Web Service (free) + Upstash Redis (free) + GitHub Pages; không mua tên miền |
| Hai địa chỉ (chốt 22/12/2026) | Địa chỉ chính là `fleet-council.onrender.com`, đủ mọi tính năng: Thanh's City và ô Website của repo trỏ về đây. README dẫn người đọc tiếng Anh sang bản GitHub Pages vì bản đó không ngủ |
| Giấy phép (chốt 22/12/2026) | Chưa có, nên không gọi dự án là mã nguồn mở. Bản hackathon là của cả năm người nhóm Auraa. Nếu sau này cả nhóm đồng ý: MIT cho code, CC BY 4.0 cho nội dung và hình vẽ |
| Tên repo (chốt 17/11/2026) | Repo GitHub đổi từ `Hackathon` thành **`the-oval`** (tên game; Fleet Council là một chế độ). Địa chỉ chơi giữ nguyên `fleet-council.onrender.com` (đổi phải tạo service Render mới). Câu chia sẻ của demo ví dùng hashtag `#TheOval` |
| Thanh's City (chốt 11/12/2026, cập nhật 15/12/2026) | The Oval là công trình **Công viên giải trí** (mã `cong-vien-giai-tri`) của [Thanh's City](https://thanhcity.onrender.com), thành phố 3D giới thiệu các sản phẩm của Thanh. Cuối màn hình tiêu đề chơi đơn và chân trang Fleet Council có biển dẫn về `https://thanhcity.onrender.com/#cong-vien-giai-tri` và link sang các sản phẩm khác. Danh sách sản phẩm nằm ở một chỗ duy nhất (`CITY` trong `app/city.js`), sau này thay bằng danh sách chung của thành phố. Chỉ là liên kết: không theo dõi, không cookie, không gọi mạng ra ngoài. Đổi tên, địa chỉ, phạm vi hay câu giới thiệu, hoặc có đường dẫn thẳng mới thì báo chủ dự án để cập nhật bên thành phố; không tự đổi một phía. Lộ trình và bản tin: mục 7 |
| Quy trình | Làm trên branch, commit; **hỏi chủ dự án trước mỗi lần push**; chỉ merge khi chủ dự án xác nhận. Đợt cân bằng dùng branch riêng cho từng chế độ: `balance_solo_1`, `balance_solo_2`… (chơi đơn) và `balance_multi_1`, `balance_multi_2`… (Fleet Council); chỉ push khi chủ dự án nói cân bằng đã ổn. `main` được bảo vệ (cấm xóa, cấm force push, job CI `checks` phải qua mới merge được) nên mọi thay đổi đi qua PR |

## 3. Trạng thái hiện tại

- **Live:** https://fleet-council.onrender.com — `/` The Oval, `/world.html` Fleet Council (online + luyện tập với bot). Free tier: ngủ sau 15 phút không ai vào (lần mở đầu có thể chờ khoảng một phút).
- **Bản GitHub Pages** (từ 22/12/2026, PR #51): https://thanhtq2701-alt.github.io/the-oval/ — chơi đơn và luyện tập Fleet Council, mở được ngay. Trên `*.github.io` trang không gọi server: không gửi số đếm, không hỏi bảng xếp hạng; phòng online và góp ý dẫn sang Render.
- **Vercel:** đã gỡ (17/11/2026) dự án Vercel `hackathon` từ thời hackathon và quyền truy cập repo của Vercel.
- **Lưu trữ:** Upstash Redis (Singapore) — phòng chơi lưu mỗi 15 giây và khi server tắt; tài khoản và bảng xếp hạng lưu vĩnh viễn; số đếm ẩn danh (`stats`) và góp ý (`feedback`) ghi cùng lượt lưu phòng, chỉ khi có thay đổi.
- **Ngôn ngữ:** toàn bộ game (giao diện + nội dung cả hai chế độ, trang góp ý) có tiếng Việt và tiếng Anh; mặc định tiếng Việt, nút đổi ngôn ngữ ở màn hình chính chơi đơn, trang góp ý và mọi màn hình của Fleet Council (PR #55); lựa chọn nhớ trên máy. Link thêm `?lang=en` hoặc `?lang=vi` mở sẵn ngôn ngữ đó (PR #49). Cách làm: game vẫn viết bằng tiếng Anh, `app/i18n.js` dịch chữ khi hiện lên trang bằng từ điển `data/vi-*.js` (khoảng 2.300 đoạn nội dung + giao diện + mẫu cho câu có số/tên). Test bắt buộc mọi nội dung và mọi thông báo của trận bot có bản tiếng Việt. Thuật ngữ: thế giới, phi công, đội, đột kích, viện trợ, Sức mạnh, Lõi Chỉ huy; chơi đơn: Chỉ huy trưởng, thuộc địa, Dân ủng hộ, Căng thẳng liên sao, Quyền kiểm soát, Lòng trung thành của Đảng, Lõi năng lượng.
- **Góp ý & thống kê:** trang `/feedback.html` (link từ cả hai chế độ) — gửi góp ý ẩn danh + mục "What this game stores". Số đếm xem ở `/api/stats`; góp ý đọc trong Upstash (key `fc:feedback`) hoặc `var/feedback.json` khi chạy local. The Oval đếm số ván bắt đầu/kết thúc, màn kết thúc, lượt kết thúc, thời lượng, số ván đi tới lượt 5/10/20/30 (`oval.reached.N`, để biết ván bỏ dở dừng ở đâu); Fleet Council đếm trận bắt đầu/kết thúc, số world, số lượt, số người thật, thời lượng (chỉ trận online). Trận bỏ dở = bắt đầu − kết thúc.
- **Phòng online** (PR #48, #50, #57): tải lại trang, rớt mạng hay server khởi động lại đều giữ chỗ, trang tự nối lại. Một phòng gặp lỗi thì chỉ phòng đó đóng, các phòng khác chơi tiếp. Chủ phòng vắng 30 giây ở phòng chờ hoặc sau trận thì quyền chủ phòng chuyển cho người đang có mặt; đang trong trận thì giữ nguyên. Trận luyện tập cũng chơi tiếp được sau khi tải lại trang: tab giữ trận đó (`fc.session` trong sessionStorage), đóng tab thì mất (PR #55).
- **Kiểm thử:** 107 test (`tools\run-checks.cmd`): 43 cho chế độ chơi đơn, 64 cho Fleet Council và server.
- **Trình duyệt** (thử 22/12/2026 trên Windows): cả hai chế độ trong Chrome, Edge, Firefox và WebKit (nhân của Safari), màn hình rộng từ 360 tới 1280 px, gồm cả chơi bằng bàn phím. Chưa thử Safari thật và trình đọc màn hình.
- **Tóm tắt cuối ván (chơi đơn):** màn kết thúc hiện "Bước ngoặt" (3 lựa chọn làm các chỉ số và Lõi năng lượng thay đổi nhiều nhất, tính trên thay đổi đã áp dụng, xếp theo lượt) thay cho 5 lựa chọn cuối cùng như trước, và "Tuyến truyện đã gặp" (ghi "chưa xong" nếu ván kết thúc giữa tuyến). Luật trong `runSummary` (`app/game-core.js`).
- **Tóm tắt sau trận (Fleet Council):** màn kết thúc có khung "Tóm tắt trận": bước ngoặt của thế giới mình (quyết định hội đồng làm thay đổi nhiều nhất, tính trên thay đổi đã áp dụng), trận đột kích thắng lấy được nhiều vàng + quặng nhất, và đóng góp của từng phi công trong đội (phiếu, kế hoạch được thực hiện, thẻ đã dùng, số lần đột kích tham gia). Nút "Sao chép tóm tắt" chép một đoạn chữ theo ngôn ngữ đang dùng để dán vào nhóm chat. Luật trong `matchSummary` (`app/world-core.js`), lưu ở `results.summary`.
- **Cấu trúc code chế độ chơi đơn:** luật của một ván (áp lựa chọn, sang lượt, khủng hoảng, tuyến truyện, màn kết thúc) nằm trong `app/game-core.js` dưới dạng hàm nhận trạng thái ván; `app/client.js` chỉ hiển thị — giống cách Fleet Council tách `world-core.js` khỏi `world-client.js`.
- **Giao diện chơi đơn:** đã làm lại toàn bộ theo hai phần: màn hình chính và lúc chơi (PR #31), màn kết thúc và kho lưu trữ (PR #32). Ván mở đầu và khép lại ở cùng cửa sổ the Oval; màn kết thúc cho thấy tình trạng trạm lúc rời ghế, huy hiệu riêng của từng kết thúc, hồ sơ đạo đức, bước ngoặt và tuyến truyện. Kho lưu trữ gập theo mục, nội dung che tới khi bấm mở.
- **14 kết thúc và bộ sưu tập (chơi đơn):** thêm "Kẻ phá sản" (The Bankrupt) cho nhiệm kỳ khép lại vì kinh tế sụp đổ, chỉ thay "Người trung dung" và "Kẻ sống sót" (hai lời kết cũ khen một nhiệm kỳ ổn định nên không hợp). Giao thức Lazarus nay nằm chung danh sách. Kho lưu trữ làm sáng huy hiệu đã đạt và đếm; chỉ lưu mã kết thúc trong trình duyệt (`oval.endings`), trang `feedback.html#privacy` đã ghi. Đo trên 1.000 ván ngẫu nhiên (seed 1): "Kẻ phá sản" 6,8% / 5,0% / 5,0% (ván 20 / 30 / 40 lượt), "Người trung dung" giảm từ 25,8% / 26,4% / 24,1% xuống 19,5% / 21,6% / 19,2%; các kết thúc khác không đổi. Chơi cân bằng và chạy theo dân ủng hộ: không đổi.
- **Lưu ván đang chơi (chơi đơn):** ván được giữ trong trình duyệt (`oval.run`, dưới 5 KB, không gửi lên server), lưu khi hiện tình huống mới và ngay sau khi xác nhận lựa chọn, nên tải lại trang không chọn lại được. Màn hình chính hiện "Tiếp tục nhiệm kỳ"; ván mới chỉ thay ván cũ sau quyết định đầu tiên; hết ván thì xóa. Trang `feedback.html#privacy` đã ghi. Luật lưu/đọc: `packRun`, `unpackRun` (`app/game-core.js`).
- **Lý do kết thúc sớm (chơi đơn):** màn kết thúc ghi rõ khi nhiệm kỳ bị cắt ngắn (`endedBy`): Kinh tế ≤ 5, Đảng phế truất, hoặc cách mạng lật đổ. Chơi ngẫu nhiên, 21% ván 20 lượt và 15,5% ván 40 lượt kết thúc vì Kinh tế ≤ 5 (400 ván mỗi loại); chơi cân bằng không gặp (0/200).
- **Công cụ mô phỏng** (`tools/sim/`, chạy lại sau mỗi lần đổi số cân bằng; có seed nên cùng lệnh cho cùng kết quả):
  - `node tools/sim/fleet.js` — Fleet Council bot đấu bot bằng chính bot và luật của phòng thật; kịch bản `4v1`, `2v2`, `3w`, `upgrade` (2v2, chỉ một bên được nâng Lõi Chỉ huy) (`--scenario`, `--matches`, `--turns`, `--seed`, `--raids off`).
  - `node tools/sim/oval.js` — chạy chính mã The Oval trong Node (DOM giả, Math.random có seed), bấm chọn thẻ như người chơi; chiến thuật `random`, `balanced`, `approval` (`--strategy`, `--games`, `--seed`, `--turns 20|30|40`).
  - `tools\run-checks.cmd` chạy thử nhanh cả hai để công cụ không bị hỏng khi mã game đổi.
- **Cân bằng đã đo** (đo lại bằng `tools/sim/` ngày 15/11/2026, seed 1):
  - Fleet Council (10 lượt, sau `balance_multi_1`): đội 4 vs 1 = 51,1% (3.000 trận, đổi bên luân phiên); 2v2 (1.000 trận) 1,72 raid/trận, 85% trận có raid, bên tấn công thắng 64%, vị trí world 50,0 / 50,0%; Command Core cuối trận trung bình Lv2,2 (Lv2 ~83%, Lv3 ~16%); 35% poll là khủng hoảng; không vòng vote nào phải chờ hết giờ. 3 world 1 người: 20.000 trận (4 seed) được 33,0 / 33,3 / 33,8% — không lệch theo vị trí (2.500 trận một seed dao động tới ±2%).
  - **Sau khi thêm trạm (PR #35):** bốn trạm giúp mọi thế giới như nhau, nhưng kinh tế chạy nhanh hơn nên lợi cho đội đông; bù bằng cách để Đặc sứ +2 (thử +3) và tăng thưởng đội ít người 2% → 4%. Đo 20.000 trận 4v1 (20 seed cách xa): đội 4 thắng 51,7% → 51,8%; raid/trận 1,58 → 1,76; bên tấn công thắng 62,9% → 65,4%; world có Command Core Lv3 cuối trận 17,4% → 45,4%. Một seed đơn lẻ lệch tới ±2–3 điểm, nên đừng kết luận từ một seed.
  - **Sau khi thêm thẻ (PR #37):** 45 tình huống (15 khủng hoảng), 110 thẻ chơi đơn; thẻ mới giữ quy ước +3 / −3 và nằm sát trung bình từng chủ đề. 4v1 (20.000 trận, 20 seed cách xa): đội 4 thắng 51,8% → 51,4%, raid/trận 1,76 → 1,72, bên tấn công thắng 65,4% (không đổi). 2v2 (4.000 trận): 49,5 / 50,5%; 3 world 1 người: 31,8 / 34,3 / 33,9%. Số tình huống lặp lại trong một trận 4 world, 10 lượt (tính theo cách rút thẻ): trung bình 4,9 → 0,9. Chơi đơn ngẫu nhiên (1.000 ván mỗi độ dài 20 / 30 / 40): The Tyrant 27,8 / 28,7 / 25,5%, The Neutral 21,1 / 21,4 / 20,3%, The Bankrupt 6,5 / 2,9 / 4,9%, kết thúc sớm 34,4 / 31,6 / 34,2%; đủ 14 màn kết thúc ở ván 40 lượt.
  - **Sau khi thêm hiệp ước thương mại (PR #38):** trận 2 thế giới không đổi. Đo 6.000 trận mỗi kịch bản (5 khối seed cách xa, đổi vị trí luân phiên), 10 lượt. 1-1-1: 1,9 hiệp ước/trận, raid 3,09 → 2,68; 1-1-1-1: 3,2 hiệp ước/trận, raid 4,78 → 4,55, thế giới có ký hiệp ước thắng 25,1% (mức chuẩn 25%). Đội 4 người: 34,1% → 35,7% trong trận 4-1-1 (chuẩn 33,3%), 25,8% → 27,7% trong trận 4-1-1-1 (chuẩn 25%). Command Core Lv3 cuối trận 1-1-1: 36% → 46%. Bài học: mọi bot trong đội đều tự đề xuất thì đội đông mời gấp bốn và thắng 38,5% ở 4-1-1, nên xác suất mời của bot chia cho số người.
  - **Công trình cấp 4 và cách tính Sức mạnh (PR #40):** trước đây mỗi cấp cộng cố định 12 Sức mạnh trong khi giá tăng dần, nên giữ tài nguyên thắng nâng cấp. Thử 6.000 trận 2v2, chỉ một bên được nâng Lõi: bên đó thắng 9,2% (10 lượt) và 12,5% (14 lượt). Nay công trình tính bằng một nửa giá, như vàng, quặng và tàu: 34,8% và 52,1%; khi tắt đột kích là 54,7% và 76,2% (luật cũ 4,6% và 2,3%), tức phần thua còn lại ở trận 10 lượt là do đột kích, không phải do cách tính. 4v1 (10.000 trận, 10 khối seed cách xa): đội 4 thắng 51,3% (10 lượt), 50,5% (14 lượt) với thưởng đội ít người 2%. 4-1-1: 36,2% → 34,5%. Đổi lại, bên dẫn giữa trận thắng nhiều hơn: 4v1 61,5% → 73,1%, 2v2 61,2% → 72,2%, 1-1-1 37,5% → 50,1%. Tăng thưởng yếu thế (sản xuất ×1,5, phòng thủ ×1,5) chỉ kéo xuống 71,7% nên không đổi. **Đo lại ngày 23/12/2026** bằng kịch bản `upgrade` có trong repo (6.000 trận, seed 1; bản trước PR #40 là commit `f642183` chạy với cùng file mô phỏng): bên được nâng Lõi thắng 9,7% → 36,0% (10 lượt), 15,8% → 52,6% (14 lượt), 4,2% → 55,1% khi tắt đột kích; bên dẫn giữa trận `2v2` thắng 61,5% → 72,7%. README dùng các số này.
  - `balance_multi_1` (đột kích): tỉ lệ "bên tấn công thắng 62%" là do bot chỉ đánh khi ước tính có lợi, không phải luật lệch. Lỗi thật: ước tính đột kích hiện cho người chơi (và bot dùng) tính sức tấn công **trước** khi trừ 10 Năng lượng của chuyến đột kích, nên cao hơn trận thật ~5%; khi ước tính ngang nhau (tỉ lệ 1,0–1,1) bên tấn công thực ra chỉ thắng 37%. Nay ước tính trừ đúng phần Năng lượng đó (bằng đúng sức mạnh dùng trong trận; tỉ lệ 1,0–1,1 → thắng 59%), bot hạ ngưỡng đột kích 1,0 → 0,95 và ngưỡng đồng ý 0,9 → 0,85 để vẫn đánh thường như trước. Đã thử giảm chiến lợi phẩm (40% vàng, 30% quặng, 20 chiến lợi phẩm): "thế giới thắng nhiều trận đột kích hơn thắng cả trận" vẫn 85–87% (thế giới mạnh vừa thắng đột kích vừa thắng trận), Command Core Lv3 tụt 16% → 7% → chưa làm, chờ playtest.
  - The Oval (sau `balance_solo_2`): chơi ngẫu nhiên (1.000 ván) đủ 12/12 màn kết thúc (thêm The Lazarus Protocol 0,3% khi Energy cạn), cao nhất The Tyrant 24,4% / The Neutral 24,1%; The Resignation 4,3% (trước 0,1%); Revolution 19%, Convergence 9%; 36,7% ván kết thúc trước lượt 40. Ván 30 lượt: Resignation 4,3%, Tyrant 28,0%; ván 20 lượt: Resignation 2,8%, Tyrant 26,1%. Chơi cân bằng (200 ván) → The Statesman 95,5%. Spam Approval (200 ván) → bị đảng phế truất 83,5%.
  - `balance_solo_2`: The Resignation hiếm không phải vì luật từ chức mà vì 15 lựa chọn "rời ghế" trong tuyến Revolution không kết thúc ván (lỗi cùng loại PR #7 đã sửa cho một lựa chọn); "Offer your resignation" chỉ xuất hiện 1 lần / 1.000 ván ngẫu nhiên. The Tyrant cao vì các lá bài trung bình cộng +0,8 Quyền kiểm soát mỗi lựa chọn (chơi ngẫu nhiên 40 lượt trôi lên ~80); thử ngưỡng 85 thay 80 → Tyrant ~18–19% ở cả ba độ dài ván — **chưa làm**, chờ số màn kết thúc thật ở `/api/stats`.
  - Chơi đơn ván ngắn (`balance_solo_1`): trước đó ván 20 lượt hầu như không gặp tuyến truyện (Revolution 4%, Scandal 5%, Convergence 0,2%; 9 màn kết thúc) vì các tuyến thường bật quanh lượt 27–33. Nay mỗi thẻ thường nặng ký hơn trong ván ngắn (`RUN_PACE` = ×1,7 cho 20 lượt, ×1,25 cho 30 lượt; trần mỗi lựa chọn 15 và 11 thay cho 9; act tuyến truyện và Energy giữ nguyên). Kết quả 1.000 ván ngẫu nhiên: **20 lượt** đủ 12 màn kết thúc, cao nhất 26,9%, Scandal 21% / Revolution 11% / Convergence 8%, 32,5% kết thúc sớm; **30 lượt** đủ 12, cao nhất Tyrant 29,3%, 22% / 14% / 10%, 31,6% kết thúc sớm (ván 40: 25,5% / 19% / 9,4%, 33,5%). Chơi cân bằng → Statesman 90,5% (20) và 96,5% (30); spam Approval → Impeached 50,5% + Martyr 25% (20), Impeached 70,5% (30). Ván 40 lượt không đổi (1.500 ván mô phỏng giống hệt).
- **Điện thoại** (rà 15/11/2026 bằng Chrome giả lập 320/360/390px, tiếng Việt, cả hai chế độ): không trang nào tràn ngang. Fleet Council trên màn hình ≤860px hiện ô bỏ phiếu kế hoạch đội ngay dưới ô bỏ phiếu tình huống (trước đó nằm sau 7 thẻ công trình).
- **Thời gian chơi ước tính:** chơi đơn 14–21 phút/ván 40 lượt (suy theo tỉ lệ: ~7–11 phút/20 lượt, ~11–16 phút/30 lượt); Fleet Council 5–10 phút/trận 10 lượt.

## 4. Lịch sử thay đổi (Pull Request)

| PR | Nội dung |
|---|---|
| #1 | Tạo Fleet Council; sửa 4 lỗi The Oval (số hiển thị ≠ số áp dụng, cộng Energy hai lần, Energy 0→1, tiêu đề Peacemaker) |
| #2 | Tinh chỉnh giao diện (font, mobile, nhãn demo ví/NFT); thêm `CLAUDE.md` |
| #3 | Link chơi online từ trang tĩnh; README hướng dẫn deploy |
| #4 | Xây công trình cần cả đội bỏ phiếu |
| #5 | Lưu phòng + tài khoản PIN qua Upstash; `/healthz` |
| #6 | Gom về một deployment duy nhất |
| #7 | Sửa 3 lỗi tuyến truyện The Oval (từ chức, phế truất trong cách mạng, câu "Lease to Allies") |
| #8 | Đặt tàu và viện trợ cần cả đội bỏ phiếu |
| #9 | Đợt cân bằng lớn cho Fleet Council và The Oval |
| #10 | Gom tài liệu vào `docs/PROJECT.md`, lưu trữ tài liệu cũ vào `old/` |
| #11 | Công cụ mô phỏng cân bằng có seed cho cả hai chế độ (`tools/sim/`); đo lại số cân bằng |
| #12 | Số đếm ẩn danh, trang góp ý `feedback.html` + mục "What this game stores"; chốt quyết định dữ liệu người chơi |
| #13 | Chơi đơn: tách luật sang `game-core.js` (+12 test), chọn độ dài ván 20/30/40, mục "How to play" |
| #14 | Chơi đơn chuyển sang bối cảnh vũ trụ (698 đoạn chữ, số liệu giữ nguyên); hướng dẫn chơi song ngữ Việt/Anh cho cả hai chế độ; chốt: không có kế nhiệm, quy ước branch cân bằng theo chế độ |
| #15 | `balance_solo_1`: ván chơi đơn 20/30 lượt có nhịp nhanh hơn (`RUN_PACE`) để vẫn gặp tuyến truyện; ván 40 lượt không đổi |
| #16 | GitHub Actions chạy toàn bộ checks trên mỗi PR; ghi câu trả lời cho các câu hỏi mở; Nova Kepler không lệch |
| #17 | Tiếng Việt cho toàn bộ game (mặc định, có nút English); gợi ý ván/trận đầu cho cả hai chế độ |
| #18 | Sửa tài liệu: số test (49), tên branch cân bằng trong lộ trình |
| #19 | Chuẩn bị playtest: `docs/PLAYTEST.md`; sửa giao diện điện thoại (kế hoạch đội lên gần ô bỏ phiếu, bảng xếp hạng vừa màn 360px, dịch "Tap again to confirm", ô PIN); sửa tài liệu lệch |
| #20 | Fleet Council: tóm tắt sau trận (bước ngoặt, trận đột kích lớn nhất, đóng góp từng phi công) + nút sao chép để chia sẻ; thêm số đếm kế hoạch được thực hiện và số lần đột kích tham gia (+1 test) |
| #21 | Chơi đơn: màn kết thúc hiện 3 bước ngoặt (theo thay đổi đã áp dụng) và các tuyến truyện đã gặp (+1 test) |
| #22 | `balance_multi_1`: ước tính đột kích tính cả 10 Năng lượng của chuyến đột kích (khớp trận thật); bot hạ ngưỡng đột kích để giữ tần suất cũ |
| #23 | `balance_solo_2`: 15 lựa chọn "rời ghế" trong tuyến Revolution kết thúc ván bằng The Resignation; "Offer your resignation" xét Approval lúc đề nghị (+1 test) |
| #24 | Đổi tên repo `Hackathon` → `the-oval`: README, hashtag chia sẻ `#TheOval`, ghi quyết định; ghi nhận đã gỡ Vercel |
| #25 | Chơi đơn: lựa chọn Deputy (tuyến Convergence) đổi câu chữ thành giao quyền điều hành, không rời ghế; lời kể The Resignation dùng chung cho mọi lý do rời ghế |
| #26 | Fleet Council: thêm 3 khủng hoảng (Water Contamination, Crop Blight, Navigation Blackout), mỗi lựa chọn -3 như các khủng hoảng khác |
| #27 | Fleet Council: thêm 3 tình huống thường (Dockworkers' Festival, Beacon Auction, Hydroponics Show) |
| #28 | Fleet Council: 3 tình huống của #27 nâng từ +2 lên +3 như mọi tình huống thường; sửa vài câu dịch ("hội chợ của trạm", "đội bến cảng"); "Power down nonessential systems" bỏ Morale +1 không khớp lời kể (vẫn -3) |
| #29 | Biển hiệu Thanh's City ở cả hai chế độ: link về công trình Công viên giải trí và sang các sản phẩm khác của thành phố (`app/city.js`); README (+1 test) |
| #30 | Tài liệu: `CHANGELOG.md` (những gì người chơi thấy, để chọn tin cho bản tin Thanh's City) và lộ trình The Oval theo bốn chặng của thành phố (mục 7) |
| #31 | Chơi đơn, giao diện mới (phần 1): màn hình chính và lúc chơi dùng chung phông, màu, kiểu khung với Fleet Council; cửa sổ the Oval đổi theo chỉ số và tranh SVG cho từng chủ đề, tuyến truyện (`app/oval-art.js`); hiện sẵn cả bốn lựa chọn; thay đổi hiện ngay cạnh chỉ số; các thông báo xếp chồng thay vì đè nhau. Luật không đổi: mô phỏng cùng seed ra đúng kết quả cũ (+1 test) |
| #32 | Chơi đơn, giao diện mới (phần 2): màn kết thúc và kho lưu trữ; huy hiệu SVG cho từng kết thúc; màu tăng/giảm của Quyền kiểm soát ở màn kết thúc khớp với lúc chơi; The Lazarus Protocol có lời kết riêng (trước dùng nhầm lời của tuyến chiến tranh); sửa 14 câu kết quả nói ngược với mức đổi Kinh tế. Luật không đổi: mô phỏng cùng seed ra đúng kết quả cũ (+1 test) |
| #33 | Chơi đơn: lưu ván đang chơi trên máy và nút chơi tiếp; nút lưu và rời ván trong cài đặt; màn kết thúc ghi lý do khi ván kết thúc sớm. Luật không đổi: mô phỏng cùng seed ra đúng kết quả cũ (+3 test) |
| #34 | Chơi đơn: kết thúc thứ 13 "Kẻ phá sản" cho kinh tế sụp đổ; Giao thức Lazarus vào chung danh sách (tổng 14 kết thúc); bộ sưu tập kết thúc trong kho lưu trữ, đếm ở màn hình chính và màn kết thúc (+1 test) |
| #35 | Fleet Council: bốn trạm cho phi công, máy tự làm trạm chưa dùng; bỏ phiếu chờ thêm tối đa 8 giây để mọi người dùng trạm; thưởng đội ít người 2% → 4%; tiêu đề dùng phông có đủ dấu tiếng Việt (+5 test) |
| #36 | Nối hai chế độ: kết thúc đã đạt ở chơi đơn mở khóa danh hiệu cùng tên, hiện cạnh tên phi công trong Fleet Council (+1 test) |
| #37 | Thêm nội dung cho cả hai chế độ: 8 tình huống Fleet Council (5 khủng hoảng, 3 thường) và 10 thẻ chơi đơn (mỗi chủ đề 2 thẻ); luật không đổi |
| #38 | Fleet Council: hiệp ước thương mại giữa hai thế giới (trận 3–4 thế giới): một đội bỏ phiếu mời, đội kia bỏ phiếu trả lời ở lượt sau; +5 vàng, +5 quặng mỗi lượt trong 3 lượt, không đột kích nhau (+2 test) |
| #39 | Fleet Council: gợi ý ván đầu cho trạm và hiệp ước thương mại; gợi ý xây dựng dời sang lượt 2, đột kích sang lượt 3 |
| #40 | Fleet Council: công trình lên cấp 4; Sức mạnh tính công trình bằng một nửa số tài nguyên đã bỏ ra (trước: 12 mỗi cấp); thưởng đội ít người 4% → 2% (+1 test) |
| #41 | Tài liệu: chuyển #40 trong `CHANGELOG.md` từ "Sắp có" sang ngày merge 14/12/2026 |
| #42 | Biển Thanh's City: sản phẩm ở Trường học đổi tên thành Science Lab, theo thành phố |
| #43 | Tài liệu: mục 7 theo lộ trình mới của Thanh's City (bỏ bốn chặng, hoãn tách luật bỏ phiếu); quy tắc viết `CHANGELOG.md`; báo chủ dự án trước khi đổi tên, địa chỉ, phạm vi hay câu giới thiệu |
| #44 | Ô gợi ý ván đầu không còn che nút chính (`app/tips.js`); các nút của bảng Console có tên cho trình đọc màn hình, nút đóng × dùng được bằng bàn phím |
| #45 | Biển Thanh's City: thêm Combina ở Trường học |
| #46 | Chơi đơn: đếm ẩn danh số ván đi tới lượt 5, 10, 20 và 30; trang quyền riêng tư đã ghi |
| #47 | Server: địa chỉ hoặc JSON sai định dạng nhận lỗi 400, trước đó một địa chỉ sai có thể làm server dừng; địa chỉ mã hóa không còn đọc được file ngoài các thư mục công khai (+2 test) |
| #48 | Fleet Council: tải lại trang trong phòng online vẫn giữ chỗ; server khởi động lại thì trang tự nối lại (+1 test) |
| #49 | Link có `?lang=en` hoặc `?lang=vi` mở sẵn ngôn ngữ đó (+2 test) |
| #50 | Fleet Council: chủ phòng vắng 30 giây ở phòng chờ hoặc sau trận thì quyền chủ phòng chuyển cho người đang có mặt (+1 test) |
| #51 | Bản GitHub Pages: trang không gọi server không có ở đó; trang quyền riêng tư ghi thêm GitHub Pages và Google Fonts (+3 test) |
| #52 | Nút chia sẻ ở chơi đơn kể đúng kết quả ván; tiêu đề trang bỏ "V1.5"; biểu tượng thẻ trình duyệt, ảnh và mô tả khi gửi link (+2 test) |
| #53 | README tiếng Anh viết lại cho người ngoài dự án; luật chơi và bảng file chuyển sang `docs/GAME.md`; hai ảnh chụp màn hình tiếng Anh |
| #54 | Tài liệu: ghi rõ buổi playtest mới là kế hoạch; cập nhật số liệu, địa chỉ và lịch sử PR (`docs/PROJECT.md`, `docs/PLAYTEST.md`) |
| #55 | Giao diện Fleet Council: gợi ý và thông báo không che nút; chơi bằng bàn phím không mất chỗ; trận luyện tập còn sau khi tải lại trang; nút đổi ngôn ngữ ở mọi màn hình; sửa câu sai về phí duy trì tàu và về lúc cuộc bỏ phiếu khóa (+3 test) |
| #56 | Giao diện chơi đơn: cảnh báo khủng hoảng đứng trên tình huống tới hết lượt; gợi ý không che lựa chọn; Cài đặt dùng được bằng bàn phím; Ctrl+F trả lại cho trình duyệt; kết quả hiện số nguyên; dòng nhắc viết lại theo đúng luật; mã mở khóa Kho lưu trữ mở thật (+4 test) |
| #57 | Một lệnh gửi tay mang tên thế giới không có trong trận (như `__proto__`) từng làm dừng cả server: nay lệnh đó bị từ chối; phòng gặp lỗi thì chỉ phòng đó đóng; lý do hiện ở đầu khung nhập tên (+2 test) |
| #58 | Thêm test cho các luật quyết định trận đấu mà trước đó chưa test nào canh: ai thắng, đột kích, sản lượng, phòng thủ, thẻ đặc biệt, bảng xếp hạng sau khi server khởi động lại (+9 test); kịch bản mô phỏng `upgrade`; hướng dẫn nói đúng về phiếu im lặng |
| #59 | Gợi ý ván đầu tự đóng khi game sang màn hình khác, ở cả hai chế độ; gợi ý đầu của chơi đơn nói rõ chỉ số nào giữ cao, chỉ số nào giữ thấp; ô chọn (Cài đặt, danh hiệu, góp ý) tự vẽ màu và mũi tên vì WebKit trên Windows hiện chữ nhạt trên nền trắng (+2 test) |
| #60 | README nói rõ ai làm gì: tên người làm ở đầu trang, phần của nhóm Auraa hồi tháng 3 và phần còn giữ tới nay, các công cụ AI đã dùng; bỏ các chi tiết chưa có gì chứng minh |
| #61 | Sửa các chỗ README và `docs/GAME.md` ghi sai hoặc thiếu: mười kết thúc có từ tháng 3 (không phải chín), bản thiết kế tháng 10 do ChatGPT (Codex) viết, phần của chủ dự án hồi tháng 3, tám câu luật (giới hạn thẻ, số tàu mất khi đột kích thua, lúc tuyến truyện cuối mở ra…) |
| #62 | Fleet Council: ngay dưới phiếu của mình, phi công thấy lúc lượt kết thúc và những việc còn quyết định được (trạm, kế hoạch đội); nhãn "Cả lượt" trong báo cáo kể thêm kế hoạch đội; gợi ý ở báo cáo nói lượt sau tự bắt đầu (+1 test) |
| #63 | Thêm test cho 11 luật mà trước đó đổi số cũng không test nào báo: tỉ lệ nhận thẻ và giới hạn thẻ, tàu mất khi đột kích thắng và thua, Tinh thần và An ninh sau trận, may rủi ±15%, phục thù +30%, hiệp ước hòa bình 2 lượt sau viện trợ (+2 test) |
| #64 | Tên phi công như "Constructor" hay `__proto__` dùng được khi chơi online, có hoặc không có mã PIN; trước đó server báo nhầm là tên đã có PIN, và đặt PIN thì báo lỗi server (+1 test) |
| #65 | Giới hạn theo địa chỉ mạng: tạo 20 phòng mỗi giờ, thử vào phòng 60 lần mỗi 10 phút, sai PIN 5 lần cho một tên hoặc 20 lần cho mọi tên mỗi 10 phút; sai PIN từ nơi khác không còn khóa chủ tên; góp ý không lách được giới hạn bằng địa chỉ bịa (+1 test) |
| #66 | Server gửi kèm header bảo mật ở mọi câu trả lời: `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'self'` (trang khác không nhúng được game trong khung); chưa có chính sách script vì `index.html` còn 16 đoạn xử lý viết trong HTML (+1 test) |
| #67 | Fleet Council: hiện lại thông báo khi đề xuất đặt tàu, viện trợ và hiệp ước (trước đó không bao giờ hiện); xếp hạng luyện tập giữ được tên như "Constructor"; dòng phí nuôi tàu ghi rõ là làm tròn lên (+2 test) |
| #68 | Tài liệu `docs/BALANCE.md` (tiếng Anh): đội bốn người có lợi thế trước một người không; cách đo, số trận thắng, thua, hòa của 10.000 trận, khoảng tin cậy 95% (50,4% đến 52,3%) và nhận xét |

## 5. Lỗi trong tài liệu cũ — đối chiếu

Mười lỗi trong `old/THE-OVAL-LOI-HE-THONG-VA-CHU-TRINH-KHAC-PHUC.txt` và `old/Danh-gia-bo-sung-The-Oval.md` đều đã xử lý:

| Lỗi | Đã xử lý ở |
|---|---|
| Energy về 0 được hồi +1 trước khi kiểm tra; Energy vượt 100 | PR #1 |
| Số hiển thị khác số thực sự áp dụng | PR #1 |
| Hàm tạo câu giải thích áp hiệu ứng lần hai | PR #1 |
| Tiêu đề kết thúc Peacemaker sai | PR #1 |
| Chữ trên thẻ bị cắt ở màn hình hẹp | PR #2 |
| Thông báo ví/NFT giống giao dịch thật | PR #2 |
| Từ chức vẫn điều hành tiếp | PR #7 (đề nghị từ chức, dân quyết định); PR #23 (15 lựa chọn rời ghế khác của tuyến Revolution) |
| Kiểm tra khủng hoảng không chạy trong Revolution | PR #7 |
| "Lease to Allies" mô tả ngược số liệu | PR #7 |
| Bộ test chưa bảo vệ các lỗi đã biết | PR #1–#9 (31 test) |

## 6. Câu hỏi đã chốt và còn mở

Đã chốt (15/11/2026):

1. **Mục tiêu chính:** phát triển thành một game hay, ai cũng chơi được → ưu tiên độ hoàn thiện và trải nghiệm người chơi hơn là thêm tính năng.
2. **Ngôn ngữ:** tiếng Việt cho toàn bộ giao diện và nội dung cả hai chế độ, mặc định tiếng Việt, có nút chuyển sang tiếng Anh, lựa chọn được nhớ trên máy người chơi.
3. **Web3 / Sui:** chưa tính đến; giữ phần demo như hiện tại (có nhãn demo).
4. **Ngân sách:** 0 đồng — giữ Render free + Upstash free (server ngủ sau 15 phút không ai vào).
5. **Playtest:** kế hoạch cho ngày 17/11/2026, khoảng 10 bạn trong lớp, vài nhóm, chế độ Fleet Council, khoảng 30 phút, không ghi hình. **Chưa diễn ra** (tính tới 22/12/2026). Cách tổ chức và câu hỏi: `docs/PLAYTEST.md`.
6. **Thành viên:** nhóm Auraa ban đầu; hiện chỉ còn chủ dự án phát triển tiếp.

7. **Khôi phục PIN:** không làm lúc này.

Còn mở: ngày mới cho buổi playtest; giấy phép (cần cả nhóm Auraa đồng ý, xem mục 2).

## 7. Lộ trình phát triển

**Nguyên tắc:** đến nay mọi cân bằng dựa trên bot/mô phỏng — ưu tiên số 1 là kiểm chứng với người thật trước khi thêm tính năng.

**Giai đoạn 0 — Nền móng (~1 tuần)**
- ~~Đưa công cụ mô phỏng bot vào repo (`tools/sim/`)~~ — đã làm (xem mục 3).
- ~~GitHub Actions tự chạy test khi mở PR~~ — đã làm: `.github/workflows/checks.yml` chạy kiểm tra cú pháp, toàn bộ test và mô phỏng nhanh trên mỗi PR và mỗi commit vào `main`; ruleset `protect-main` bắt buộc job `checks` qua mới được merge.
- ~~Nút "Góp ý" trong game + thống kê ẩn danh lưu dạng số đếm trong Upstash~~ — đã làm (xem mục 3).
- Theo dõi giới hạn Upstash và Render free.

**Giai đoạn 1 — Playtest & người mới (2–3 tuần)**
- Nhóm bạn chơi thử (kế hoạch 17/11/2026, chưa diễn ra; xem `docs/PLAYTEST.md`): đo thời gian thật, chỗ khó hiểu, có muốn chơi lại không, trận 1v4 có thấy công bằng không. ~~Rà giao diện điện thoại~~ — đã làm (xem mục 3).
- ~~Hướng dẫn trận đầu tiên~~ — đã làm: phần "Cách chơi" song ngữ ở cả hai chế độ, cộng **gợi ý trong ván/trận đầu** (`app/tips.js`): khung gợi ý ngắn hiện đúng lúc, từng cái một, tự đóng khi game sang màn hình khác, có "Đã hiểu" / "Tắt gợi ý"; máy nhớ gợi ý đã xem; nút "Xem lại gợi ý" ở màn hình chính chơi đơn và trang chủ Fleet Council. Chơi đơn 5 gợi ý (chỉ số, thẻ đầu, kết quả đầu, cảnh báo khủng hoảng đầu, tuyến truyện đầu); Fleet Council 8 gợi ý (phòng chờ, bỏ phiếu, trạm, báo cáo lượt; thu hoạch và kế hoạch đội từ lượt 2, đột kích từ lượt 3; hiệp ước khi được mời lần đầu).
- ~~Giao diện tiếng Việt~~ — đã làm: cả giao diện lẫn nội dung, hai chế độ (xem mục 3).
- ~~Tóm tắt sau trận: quyết định bước ngoặt, trận raid lớn, ai đóng góp gì; thẻ chia sẻ~~ — đã làm cho cả hai chế độ (xem mục 3).
- Cân bằng lại theo dữ liệu thật (branch `balance_solo_N` cho chơi đơn, `balance_multi_N` cho Fleet Council).

**Giai đoạn 2 — Chiều sâu nội dung (1–2 tháng)**
- Fleet Council: ~~vai trò cho từng pilot (không thêm phiếu)~~ (đã làm: bốn trạm, PR #35); thêm tình huống/khủng hoảng (hiện 45 thẻ tình huống, trong đó 15 khủng hoảng, sau PR #37); ~~công trình Lv4–5~~ (đã làm cấp 4, PR #40; cấp 5 chưa cần vì trận 14 lượt mới có 12–35% thế giới đạt Lõi cấp 4); ~~ngoại giao có cấu trúc~~ (đã làm: hiệp ước thương mại, PR #38).
- Chơi đơn: ~~đồng bộ bối cảnh vũ trụ~~ (đã làm: 698 đoạn chữ viết lại, số liệu giữ nguyên); ~~cơ chế kế nhiệm~~ (chốt: không có); ~~chọn độ dài ván 20/30/40~~ (đã làm; điều kiện tuyến truyện cho ván ngắn chỉnh ở `balance_solo_1`).
- ~~Kết nối hai chế độ: kết quả The Oval mở khóa danh hiệu~~ (đã làm: danh hiệu từ kết thúc chơi đơn, PR #36).

**Giai đoạn 3 — Cộng đồng (khi có người chơi đều)**
- Mùa xếp hạng; lịch sử trận và hồ sơ pilot (chỉ pilot có PIN, có nút xóa — xem quyết định "Dữ liệu người chơi").
- Chat tự do chỉ khi có công cụ chặn/báo cáo.
- Trang quản trị nhỏ. (Khôi phục PIN: không làm lúc này.)
- PWA, tối ưu điện thoại.

**Giai đoạn 4 — Mở rộng (khi cần)**
- Nâng gói Render nếu đông người.
- Web3/Sui thật chỉ khi có lợi ích rõ cho người chơi; không bắt buộc ví để chơi.
- Nếu kiếm tiền: chỉ đồ trang trí, không bán sức mạnh.

**The Oval trong Thanh's City** (cập nhật 15/12/2026 theo lộ trình của thành phố; thay cho định hướng bốn chặng ngày 11/12/2026, đã bỏ)

Vai trò: trò chiến lược của Công viên giải trí (mã `cong-vien-giai-tri`). The Oval vẫn chạy và làm tiếp theo kế hoạch riêng ở trên (Giai đoạn 1–4); bước tiếp theo vẫn là playtest với người thật (Giai đoạn 1). Web3/Sui thật và kiếm tiền giữ ở Giai đoạn 4, "khi cần". Việc lớn thì đề xuất trước, chờ chủ dự án duyệt. Có những quãng tạm dừng theo lịch của Thanh: khi đó chỉ sửa khi trang hỏng.

- **Biển dẫn và danh sách sản phẩm:** chỗ đặt biển và hằng số `CITY` ghi ở quyết định "Thanh's City" (mục 2). Đổi tên, địa chỉ, phạm vi hay câu giới thiệu của sản phẩm thì báo chủ dự án, không tự đổi một phía.
- **Bản tin tuần:** chủ dự án viết bản tin từ `CHANGELOG.md`. Mỗi PR làm thay đổi thứ người chơi thấy thêm một dòng: một thay đổi, ghi chế độ và số PR, viết cho người chơi, đủ gọn để chép sang bản tin. Ngày là ngày lên `main`; lô nội dung hẹn ngày mở thì ghi ngày mở. Chỉ ghi điều đã merge; không phóng đại, không ghi số người chơi hay hiệu quả chưa đo. Ngày nào nhiều dòng thì đặt thay đổi người chơi thấy rõ nhất lên đầu.
- **Buổi chơi chung:** báo qua bản tin tuần; tin phải vừa khung bản tin (tiêu đề tối đa 90 ký tự, chi tiết tối đa 240). Bản tin ghi giờ chơi và link `/world.html`; gần giờ mới tạo phòng và gửi link phòng, vì phòng bị xóa sau 2 giờ không hoạt động. Chưa làm phòng hẹn giờ.
- **Tách luật bỏ phiếu:** hoãn tới khi có sản phẩm thứ hai thật sự cần bỏ phiếu; không tách mã chỉ vì "sau này dùng chung". Sản phẩm ở Tòa thị chính chưa nằm trong danh sách đã duyệt của thành phố nên chưa có ngày. Khi làm: trước hết chỉ tách luật thuần: đếm phiếu (`tallyPoll`), thông qua (`crewApproves`), vòng đời đề xuất. Mô phỏng cùng seed phải ra đúng số cũ. Nhịp phiên họp, danh sách người được bầu và bầu kín để khi bắt đầu sản phẩm cần chúng.
- **Danh sách sản phẩm chung:** thành phố chưa có, chưa hẹn ngày. Khi có, cập nhật `CITY` trong `app/city.js` bằng công cụ chạy tay, không tải lúc người chơi mở trang.

## 8. Thư mục `old/` (lưu trữ, không chỉnh sửa)

| File | Nội dung | Còn dùng để |
|---|---|---|
| `old/THE-OVAL-Ho-so-dinh-huong-va-phat-trien-game-vu-tru.txt` | Hồ sơ đánh giá + định hướng + kế hoạch 14 mốc deploy (26/10/2026), do ChatGPT (Codex) viết | Tham khảo thiết kế dài hạn (tài nguyên, chiến đấu, ngoại giao, kiến trúc) |
| `old/PROMPT-BAN-GIAO-COPILOT-THE-OVAL-VA-LOI-NHAN.txt` | Prompt bàn giao cho Copilot, toàn văn kế hoạch, **lời nhắn cá nhân gửi Thanh** (phần C) | Đọc lại lời nhắn; nguyên tắc làm việc |
| `old/THE-OVAL-THONG-TIN-CAN-XAC-NHAN.txt` | Biểu mẫu chốt yêu cầu (đã điền mục 1.1–1.6) | Các câu chưa trả lời → đã chuyển thành mục 6 ở trên |
| `old/THE-OVAL-LOI-HE-THONG-VA-CHU-TRINH-KHAC-PHUC.txt` | 10 lỗi + quy trình sửa từng lỗi (27/10/2026) | Đã xử lý hết — xem mục 5 |
| `old/Danh-gia-bo-sung-The-Oval.md` | Đánh giá bổ sung lỗi (21/10/2026) | Đã xử lý hết |
| `old/copilot_instructions_uiux.md.txt` | Hướng dẫn UI/UX cho Copilot | Tham khảo khi làm lại giao diện |
| `old/hackathon/Hackathon Script.docx`, `Slide.pdf` | Bài nộp hackathon gốc (kịch bản + slide) | Xem lại bài nộp gốc |
