// Vietnamese for the solo story's interface: title screen, HUD, cards, notifications, end screen and
// archives, plus the arc names in capitals. Story text is in data/vi-solo-content.js.
(function (root) {
  const I = root.TheOvalI18n;
  if (!I) return;

  const BAR = {
    'Public Approval': 'Dân ủng hộ',
    'Interstellar Tension': 'Căng thẳng liên sao',
    'Economic State': 'Kinh tế',
    'State Control': 'Quyền kiểm soát',
    'Party Loyalty': 'Lòng trung thành của Đảng',
    'Energy Core': 'Lõi năng lượng'
  };
  const TOPIC = {
    ENVIRONMENT: 'MÔI TRƯỜNG', WAR: 'CHIẾN TRANH', ECONOMY: 'KINH TẾ', 'CIVIL RIGHTS': 'DÂN QUYỀN',
    CIVILRIGHTS: 'DÂN QUYỀN', SCANDAL: 'BÊ BỐI', GIFT: 'QUÀ TẶNG', ARC: 'TUYẾN TRUYỆN'
  };
  const list = (text, t) => text.split(', ').map(x => t(x)).join(', ');

  I.add(Object.assign({}, BAR, TOPIC, {
    'The Oval · Space governance game': 'The Oval · Game điều hành trạm vũ trụ',
    // Title screen
    'Every decision has a cost.': 'Quyết định nào cũng có cái giá của nó.',
    '🔗 CONNECT SUI WALLET · DEMO': '🔗 KẾT NỐI VÍ SUI · DEMO',
    'Solo story · 20, 30 or 40 turns': 'Chơi đơn · 20, 30 hoặc 40 lượt',
    'You command a station at the edge of the sector. Each turn brings one hard call, and your choices decide how you will be remembered.':
      'Bạn chỉ huy một trạm vũ trụ ở rìa khu vực. Mỗi lượt là một quyết định khó, và lựa chọn của bạn quyết định người đời sẽ nhớ về bạn thế nào.',
    'Continue your term': 'Tiếp tục nhiệm kỳ',
    'Starting a new term replaces it.': 'Bắt đầu nhiệm kỳ mới sẽ thay thế ván này.',
    'Choose your term': 'Chọn độ dài nhiệm kỳ',
    'turns': 'lượt',
    'Team multiplayer. Each team is a world: vote together, build your planet, harvest, raid rivals and climb the pilot ranking.':
      'Chơi đội nhiều người. Mỗi đội là một thế giới: cùng bỏ phiếu, xây hành tinh, thu hoạch, đột kích đối thủ và leo bảng xếp hạng phi công.',
    'Archives': 'Kho lưu trữ',
    'Explore all the different endings, cards, and classified story files.': 'Khám phá mọi màn kết thúc, các thẻ và hồ sơ cốt truyện mật.',
    'Press': 'Nhấn',
    'at any time to enter a cheat code': 'bất cứ lúc nào để nhập mã gian lận',
    'Enter cheat code…': 'Nhập mã gian lận…',

    // HUD
    'TURN': 'LƯỢT',
    'Settings': 'Cài đặt',
    'ARC ACTIVE': 'ĐANG CÓ TUYẾN TRUYỆN',
    '♩ Music': '♩ Nhạc',
    '♩ On': '♩ Bật',
    'Approval': 'Ủng hộ',
    'Tension': 'Căng thẳng',
    'Control': 'Kiểm soát',
    'Loyalty': 'Trung thành',
    'Energy': 'Năng lượng',
    'Economy': 'Kinh tế',
    'Continue →': 'Tiếp tục →',
    'Public Approval is at 80 or more: this turn the Economy does better, but Approval rises only half as much.': 'Dân ủng hộ từ 80 trở lên: lượt này Kinh tế có lợi hơn, nhưng Ủng hộ chỉ tăng được một nửa.',
    'State Control is at 80 or more: this turn Approval falls further and rises less.': 'Quyền kiểm soát từ 80 trở lên: lượt này Ủng hộ giảm nhiều hơn và tăng ít hơn.',
    'Party Loyalty is at 80 or more: in this scandal the other bars fall less, but Party Loyalty falls further.': 'Lòng trung thành của Đảng từ 80 trở lên: trong vụ bê bối này, các chỉ số khác giảm ít hơn, còn lòng trung thành của Đảng giảm nhiều hơn.',
    'State Control is below 30: Party Loyalty drops by 1 every turn.': 'Quyền kiểm soát dưới 30: mỗi lượt Lòng trung thành của Đảng giảm 1.',

    // Cards
    'Tap again to confirm': 'Chạm lần nữa để xác nhận',
    'Your decision': 'Quyết định của bạn',
    'No immediate stat movement.': 'Các chỉ số chưa thay đổi ngay.',
    'The policy stabilizes supply quickly, but environmental and community costs spark new backlash.': 'Chính sách ổn định nguồn cung nhanh chóng, nhưng cái giá về môi trường và cộng đồng gây ra làn sóng phản đối mới.',
    'Impact is limited for now, but stakeholders will watch implementation closely.': 'Tác động trước mắt còn hạn chế, nhưng các bên liên quan sẽ theo dõi sát việc thực hiện.',
    '🔒 Labeled Disloyal. Blocked by Party.': '🔒 Bị coi là bất trung. Đảng chặn lựa chọn này.',
    'Story Arc Activated': 'Tuyến truyện bắt đầu',

    // Settings and console
    'Governance Settings': 'Cài đặt điều hành',
    'Soundtrack Profile': 'Bộ nhạc nền',
    'Default Ambient': 'Không gian mặc định',
    'Clockwork Pressure': 'Áp lực đồng hồ',
    'Imperial Resonance': 'Âm vang đế chế',
    'Digital Void': 'Khoảng trống số',
    'Cheat Mode': 'Chế độ gian lận',
    'Enable Console': 'Bật bảng điều khiển',
    'Disable Console': 'Tắt bảng điều khiển',
    'Close console': 'Đóng bảng điều khiển',
    'Return to Office': 'Quay lại the Oval',
    'Save and leave': 'Lưu và về màn hình chính',
    'Status Manipulator': 'Chỉnh chỉ số',
    'Hidden Metrics': 'Chỉ số ẩn',
    'Executive Powers': 'Quyền hành pháp',
    '+ Skip Turn': '+ Bỏ qua lượt',
    '🔓 Decrypt All Files': '🔓 Giải mã mọi hồ sơ',
    'Soundtrack profile updated.': 'Đã đổi bộ nhạc nền.',
    'Executive Order: Time advanced.': 'Lệnh hành pháp: thời gian đã được tua nhanh.',
    'ALL FILES DECRYPTED. ACCESS GALLERY VIA MAIN MENU.': 'MỌI HỒ SƠ ĐÃ ĐƯỢC GIẢI MÃ. MỞ KHO LƯU TRỮ Ở MÀN HÌNH CHÍNH.',
    '🔓 Gallery Unlocked': '🔓 Đã mở khóa kho lưu trữ',

    // Demo wallet and NFT
    '⌛ CONNECTING...': '⌛ ĐANG KẾT NỐI...',
    '0x7a2d...3f1e · DEMO WALLET': '0x7a2d...3f1e · VÍ DEMO',
    'Demo wallet connected. No real Sui connection is made.': 'Đã kết nối ví demo. Không có kết nối Sui thật nào được tạo.',
    'Preparing demo mint...': 'Đang chuẩn bị đúc NFT demo...',
    'Demo mint finished (no real transaction).': 'Đã đúc NFT demo xong (không có giao dịch thật).',
    "🎉 Demo complete\n\nThis is a preview of how a Legacy NFT ('Lazarus Fragment') would be minted on Sui.\nNo transaction was sent and nothing was recorded on-chain.":
      "🎉 Hoàn tất bản demo\n\nĐây là bản xem trước cách một NFT Di sản ('Lazarus Fragment') sẽ được đúc trên Sui.\nKhông có giao dịch nào được gửi và không có gì được ghi lên chuỗi.",

    // Notifications from the rules
    '⚠ Party Revolt: your own party has voted you out.': '⚠ Đảng nổi loạn: chính Đảng của bạn đã bỏ phiếu phế truất bạn.',
    '⚠ Approval is collapsing: improve it this turn or face an Approval Crisis.': '⚠ Dân ủng hộ đang sụp đổ: hãy cải thiện trong lượt này, nếu không sẽ gặp Khủng hoảng ủng hộ.',
    '⚠ Approval Crisis: Confidence reset, penalties applied across Economy and Loyalty.': '⚠ Khủng hoảng ủng hộ: niềm tin được đặt lại, Kinh tế và Lòng trung thành bị phạt.',
    '⚠ The economy is failing: improve it this turn or face an Economic Collapse.': '⚠ Kinh tế đang suy sụp: hãy cải thiện trong lượt này, nếu không sẽ gặp Sụp đổ kinh tế.',
    '⚠ Economic Collapse: Markets subsidized, immense public backlash absorbed.': '⚠ Sụp đổ kinh tế: thị trường được trợ giá, chính quyền hứng làn sóng phẫn nộ khổng lồ.',
    'Your remaining supporters rally in the streets: Approval steadies at 20.': 'Những người ủng hộ còn lại xuống đường: Dân ủng hộ giữ ở mức 20.',
    '⚠ Warning: Low Party Loyalty restricted your options.': '⚠ Cảnh báo: Lòng trung thành của Đảng thấp đã hạn chế lựa chọn của bạn.',

    // End screen
    'Moral Profile': 'Hồ sơ đạo đức',
    'Logic': 'Lý trí',
    'Empathy': 'Thấu cảm',
    'Freedom': 'Tự do',
    'Order': 'Trật tự',
    'Caution': 'Thận trọng',
    'Courage': 'Can đảm',
    'Pragmatism': 'Thực dụng',
    'Integrity': 'Chính trực',
    'Turning Points': 'Bước ngoặt',
    'No choice moved the bars this run.': 'Ván này không lựa chọn nào làm thay đổi các chỉ số.',
    'Your term is over': 'Nhiệm kỳ đã khép lại',
    'The economy collapsed and took your term with it.': 'Kinh tế sụp đổ, kéo theo nhiệm kỳ của bạn.',
    'Your own party voted you out of office.': 'Chính Đảng của bạn đã bỏ phiếu phế truất bạn.',
    'The revolution drove you out of office.': 'Cuộc cách mạng đã lật đổ bạn.',
    'Remembered as': 'Dấu ấn để lại',
    'New ending': 'Kết thúc mới',
    'You can now wear it as a title in': 'Bạn có thể dùng nó làm danh hiệu trong',
    'Reached': 'Đã đạt',
    'The station you leave behind': 'Trạm vũ trụ bạn để lại',
    'Story Arcs Met': 'Tuyến truyện đã gặp',
    'Completed': 'Đã đi hết',
    'Unfinished': 'Chưa xong',
    'No story arc this run.': 'Ván này chưa gặp tuyến truyện nào.',
    'Play Again': 'Chơi lại',
    'Mint Legacy NFT (demo)': 'Đúc NFT Di sản (demo)',
    'Share on X': 'Chia sẻ lên X',

    'The lights went out one by one.': 'Những ngọn đèn tắt dần, từng ngọn một.',
    'Commander of a Silent Station': 'Chỉ huy của một trạm im lặng',
    'Healed the Divide': 'Hàn gắn chia rẽ',
    'By de-escalating global tension before the brink, you secured an era of prosperity without firing a single shot.':
      'Bằng cách hạ nhiệt căng thẳng trước bờ vực, bạn mở ra một kỷ nguyên thịnh vượng mà không cần bắn một phát súng nào.',
    'Energy core depleted': 'Lõi năng lượng cạn kiệt',
    'Energy core depleted. The space station has collapsed. Preparing to extract Legacy Data...': 'Lõi năng lượng cạn kiệt. Trạm vũ trụ đã sụp đổ. Đang chuẩn bị trích xuất Dữ liệu Di sản...',
    'The space station has collapsed. Preparing to extract Legacy Data...': 'Trạm vũ trụ đã sụp đổ. Đang chuẩn bị trích xuất Dữ liệu Di sản...',

    // Arc names in capitals (HUD label)
    'CONVERGENCE ROUTE': 'CON ĐƯỜNG HỘI TỤ',
    'THE SCANDAL': 'VỤ BÊ BỐI',
    'THE REVOLUTION': 'CUỘC CÁCH MẠNG',
    'THE PERMANENT RECORD': 'HỒ SƠ VĨNH VIỄN',

    // Archives
    '← Return': '← Quay lại',
    'The Oval Archives': 'Kho lưu trữ The Oval',
    'Every file gives part of the story away. Open one only when you want to know.': 'Hồ sơ nào cũng tiết lộ một phần câu chuyện. Chỉ mở khi bạn muốn biết trước.',
    'Trigger Condition:': 'Điều kiện kích hoạt:',
    'From turn 6: Interstellar Tension above 80% for 3 turns (or 98%)': 'Từ lượt 6: Căng thẳng liên sao trên 80% suốt 3 lượt (hoặc chạm 98%)',
    'Party Loyalty < 30%': 'Lòng trung thành của Đảng < 30%',
    'State Control below 30% for 3 turns (or below 25%) while Approval is under 55%, or after turn 10, Approval below 10% for 3 turns':
      'Quyền kiểm soát dưới 30% suốt 3 lượt (hoặc dưới 25%) khi Dân ủng hộ dưới 55%, hoặc sau lượt 10, Dân ủng hộ dưới 10% suốt 3 lượt',
    'The last turn of the run (20, 30 or 40)': 'Lượt cuối của ván (20, 30 hoặc 40)'
  }), [
    [/^(Public Approval|Interstellar Tension|Economic State|State Control|Party Loyalty|Energy Core) ([+-]?\d+(?:\.\d+)?)$/, m => `${BAR[m[1]]} ${m[2]}`],
    [/^\/ (\d+)$/, m => `/ ${m[1]}`],
    [/^(\d+–\d+) min$/, m => `${m[1]} phút`],
    [/^Turn (\d+) \/ (\d+)$/, m => `Lượt ${m[1]} / ${m[2]}`],
    [/^Turn (\d+)$/, m => `Lượt ${m[1]}`],
    [/^(Approval|Tension|Economy|Control|Loyalty):$/, (m, t) => t(m[1]) + ':'],
    [/^(Lower|Raise) (Approval|Tension|Economy|Control|Loyalty) by 5$/, (m, t) => `${m[1] === 'Lower' ? 'Giảm' : 'Tăng'} ${t(m[2])} 5 điểm`],
    [/^Short-term gains for (.+) come with pressure on (.+)\.$/, (m, t) => `Lợi ích trước mắt cho ${list(m[1], t)} đi kèm áp lực lên ${list(m[2], t)}.`],
    [/^The move lands well and improves (.+)\.$/, (m, t) => `Nước đi được đón nhận và cải thiện ${list(m[1], t)}.`],
    [/^The decision carries risk, with strain concentrated on (.+)\.$/, (m, t) => `Quyết định có rủi ro, áp lực dồn lên ${list(m[1], t)}.`],
    [/^Party revolt brewing: raise Party Loyalty above 10 within (\d+) turns? or your party will remove you\.$/,
      m => `Đảng sắp nổi loạn: hãy đưa Lòng trung thành của Đảng lên trên 10 trong ${m[1]} lượt, nếu không Đảng sẽ phế truất bạn.`],
    [/^Arc triggered: (.+)$/, (m, t) => `Tuyến truyện bắt đầu: ${t(m[1])}`],
    [/^Unknown code: (.*)$/, m => `Mã không hợp lệ: ${m[1]}`],
    [/^([A-Z ]+) · (.+)$/, (m, t) => `${t(m[1])} · ${t(m[2])}`],
    [/^Endings reached: (\d+) \/ (\d+)$/, m => `Kết thúc đã đạt: ${m[1]} / ${m[2]}`],
    [/^I ruled The Oval for (\d+) turns and got the ending “(.+)” \(Approval (\d+), Economy (\d+)\)\. Which ending would you get\? #TheOval$/,
      (m, t) => `Mình đã chỉ huy The Oval ${m[1]} lượt và nhận kết thúc “${t(m[2])}” (Ủng hộ ${m[3]}, Kinh tế ${m[4]}). Bạn sẽ nhận kết thúc nào? #TheOval`],
    [/^Story Arcs \((\d+)\)$/, m => `Tuyến truyện (${m[1]})`],
    [/^Classified Decision Files \((\d+)\)$/, m => `Hồ sơ quyết định mật (${m[1]})`],
    [/^(\d+) files$/, m => `${m[1]} hồ sơ`],
    [/^(\d+)-act arc$/, m => `Tuyến truyện ${m[1]} hồi`],
    [/^Act (\d+): (.+)$/, (m, t) => `Hồi ${m[1]}: ${t(m[2])}`]
  ]);
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
