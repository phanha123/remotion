import type {Caption} from '@remotion/captions';

export const fps = 24;
export const leadFrames = 3;
type StoryCaption = Caption & {timestampMs: null; confidence: null};

const beat = (name: string, lines: string[], tail = 8) => {
	let frame = leadFrames;
	const captions: StoryCaption[] = lines.map((line) => {
		const text = line.replaceAll('|', '\n');
		const spoken = text.replaceAll('\n', ' ');
		const startMs = (frame * 1000) / fps;
		frame += Math.ceil(fps * Math.max(1.28, spoken.length / 16));
		return {
			text,
			startMs,
			endMs: (frame * 1000) / fps,
			timestampMs: null,
			confidence: null,
		};
	});
	return {name, frames: frame + tail, captions, tail};
};

const card = (name: string, seconds: number) => ({
	name,
	frames: Math.round(seconds * fps),
	captions: [] as StoryCaption[],
	tail: 0,
});

// Bản đọc: giữ nguyên chữ ở các đoạn thu dùng lại. Cắt bớt một số câu
// giải thích và đối đầu; dùng | để ngắt phụ đề, không phải để ngắt âm.
export const story = {
	hookLab: beat('Một giây trước', [
		'Một giây trước, hắn còn ở phòng thí nghiệm|hiện đại nhất thế kỷ hai mươi mốt.',
	]),
	hookPursuit: beat('Năm bước chân', [
		'Một giây sau, hắn mở mắt giữa rừng già Tây Sơn,|năm một nghìn bảy trăm bảy mươi mốt.',
		'Cách miệng hổ đúng năm bước chân.',
	]),
	hookIdentity: beat(
		'Một thân xác khác',
		[
			'Thân xác hắn đang mang là của Hồ Thơm, mười tám tuổi,|người hậu thế gọi là Nguyễn Huệ.',
			'Lịch sử đã định sẵn ngày chết của người này.',
			'Trần Phong vừa chết một lần.',
			'Hắn không định chết lần nữa theo kịch bản của ai.',
		],
		15,
	),
	title: card('Tựa · Lịch sử giả tưởng', 5.6),
	alarm: beat('Phòng lõi · 99%', [
		'Chín mươi chín phần trăm.',
		'Con số xanh lạnh treo trên màn hình ba chiều, giữa|căn phòng ngập ánh đèn đỏ và tiếng còi rú từng hồi dài.',
		'Không khí khét lẹt mùi lớp cách điện đang chảy.',
		'Sàn thép rung lên dưới đế giày, đều đặn|như nhịp tim của một con quái vật vừa thức giấc.',
	]),
	core: beat('Lõi phản vật chất', [
		'Giữa mái vòm, một khối cầu trắng xanh lơ lửng|trong chiếc lồng từ trường vô hình.',
		'Đó là phản vật chất, bản soi gương|của vật chất thường.',
		'Chiếc lồng giữ nó đang yếu dần.',
	]),
	evacuate: beat('Sơ tán', [
		'Cảnh báo. Trường giam giữ suy giảm.',
		'Rò rỉ tám mươi lăm phần trăm.|Đề nghị sơ tán toàn bộ.',
		'Hàng chục bóng áo trắng ùa về phía thang máy,|có người vừa chạy vừa khóc.',
		'Chỉ một người không chạy.',
	]),
	console: beat('Mười năm ở lại', [
		'Trần Phong đứng trước bàn điều khiển,',
		'mười ngón tay lướt trên bàn phím ánh sáng|nhanh đến nhòe đi.',
		'Ba mươi lăm tuổi, giáo sư vật lý,|chuyên gia vũ khí.',
		'Hắn đã tạo ra Siêu Não, bộ óc lượng tử|có thể tính trước tương lai.',
		'Mười năm đời hắn đang nằm trong con số|chín mươi chín phần trăm kia.',
	]),
	door: beat('Cửa thang máy', [
		'“Giáo sư Phong! Đi thôi! Nó sắp nổ rồi!”',
		'Một trợ lý trẻ bám khung cửa thang máy,|gào đến khản giọng.',
		'“Im đi!” Trần Phong không quay đầu.',
		'“Còn đúng một phần trăm.|Ngắt điện lúc này là mười năm đổ xuống cống.”',
		'Cửa thang máy khép lại, cắt ngang tiếng gào|gọn như một sợi dây đứt.',
	]),
	sync: beat('Đồng bộ ý thức', [
		'“Siêu Não. Trạng thái đồng bộ.”',
		'Ghép ý thức vào lõi. Chín mươi chín phẩy bốn phần trăm.',
		'Lồng từ trường sụp sau mười lăm giây.',
		'“Xả khí làm lạnh vào buồng lõi. Toàn bộ công suất.”',
		'Không thực hiện được. Van an toàn bị kẹt.',
		'Khuyến nghị rời phòng ngay, Giáo sư.',
	]),
	deadline: beat('Không còn lối thoát', [
		'Trần Phong dừng tay. Hắn ngẩng lên nhìn khối cầu|đang đập, phình ra rồi co lại',
		'như một trái tim bằng ánh sáng sắp vỡ tung.',
		'Hắn tính nhanh khoảng cách tới lối thoát|và thời gian còn lại. Kết quả bằng không.',
		'Hắn bật cười, một tiếng ngắn và khô,|không chút sợ hãi.',
	]),
	upload: beat(
		'Tạm biệt, Giáo sư',
		[
			'“Không giữ được nó thì ta đi cùng nó.',
			'Siêu Não, sao chép ý thức,|đẩy hết dữ liệu não ta lên mạng lượng tử. Ngay.”',
			'Đã nhận lệnh. Đang tải lên. Tạm biệt, Giáo sư.',
			'Giọng nói vẫn phẳng lì như mọi lần,',
			'vậy mà trong một khoảnh khắc,|hắn nghe ra nó giống một lời tiễn biệt.',
		],
		12,
	),
	whiteout: beat('Ánh sáng đến trước', [
		'Trần Phong không nghe thấy tiếng nổ.',
		'Ánh sáng đến trước, vì nó nhanh hơn âm thanh|gần chín trăm nghìn lần.',
		'Một màu trắng tuyệt đối nuốt lấy bàn điều khiển,|nuốt lấy mái vòm, rồi nuốt luôn chính hắn.',
		'Thân xác Trần Phong biến mất.|Câu chuyện của hắn thì chưa.',
	]),
	rewind: beat('Lịch sử tua ngược', [
		'Không có trên dưới, không có trước sau,|chỉ có cơn đau của dữ liệu.',
		'Hàng tỷ tỷ mảnh ý thức bị nén chặt, xé vụn,|rồi bắn qua một lỗ sâu.',
		'Đó là thứ đường hầm có thể nối hai thời điểm|cách nhau hàng thế kỷ.',
		'Hắn thấy lịch sử trôi ngược như cuộn phim tua lùi.',
		'Tháp kính sụp xuống thành ruộng lúa.',
		'Tiếng còi tàu lùi dần thành tiếng mõ làng.',
	]),
	transfer: beat(
		'Một nghìn bảy trăm bảy mươi mốt',
		[
			'Mất ba mươi phần trăm dữ liệu.|Phát hiện cơ thể tương thích.',
			'Năm một nghìn bảy trăm bảy mươi mốt,|phủ Quy Nhơn, xứ Đàng Trong. Tiến hành nhập thể.',
			'Trần Phong thét lên mà không có cổ họng nào|phát ra tiếng.',
			'Hắn như cả một đại dương|bị dốc vào một chiếc chum sành.',
			'Chật, nóng, rồi nứt toác. Rồi tất cả tắt phụt.',
		],
		16,
	),
	wake: beat('Tiếng ve', [
		'Tiếng ve.',
		'Hàng nghìn con ve kêu ran trên đầu, đặc như|một tấm lưới âm thanh trùm kín khu rừng.',
		'Xen giữa tiếng ve là một giọng người|vỡ ra vì hoảng loạn.',
		'“Hồ Thơm! Đừng nhúc nhích!”',
		'Trần Phong mở mắt. Nắng chiều xuyên qua tán lá|thành từng vệt vàng gắt, đâm thẳng vào con ngươi.',
		'Đầu hắn nhức như bị ai khoan từ phía trán vào.',
		'Mùi đất đỏ ẩm, mùi hoa rừng ngọt đến phát ngấy,|và lẩn trong đó là mùi khai nặng của thú dữ.',
	]),
	palm: beat('Không phải bàn tay mình', [
		'Hắn chống tay định ngồi dậy, rồi khựng lại.',
		'Bàn tay đang bấu xuống lớp lá khô không phải tay hắn.',
		'Tay Trần Phong thon trắng, chai đầu ngón|vì bàn phím.',
		'Bàn tay này to bản, da sạm như đồng hun,|đốt ngón thô như mấu tre.',
		'Cánh tay rắn chắc kiểu người quen gánh nặng từ nhỏ.',
	]),
	breath: beat('Có tiếng gừ', [
		'Tấm áo vải thô đã rách toạc,|từ vai trái xuống ngực là một vệt rát bỏng.',
		'Mỗi nhịp thở như lửa liếm qua lồng ngực.',
		'Mình còn sống. Không. Ai đó còn sống,|và mình đang ở bên trong người đó.',
		'Một tiếng gừ trầm vang lên, thấp đến mức|hắn cảm thấy nó qua mặt đất trước khi tai kịp nghe.',
		'Trần Phong ngẩng đầu.',
	]),
	fiveSteps: beat('Mắt hổ phách', [
		'Năm bước chân.',
		'Một con hổ đực vằn đen trên nền lông vàng sẫm,|vai cao ngang thắt lưng người lớn.',
		'Đôi mắt hổ phách nhìn hắn không chớp, cái nhìn của kẻ|đã vờn con mồi đủ lâu và giờ chỉ còn chờ ăn.',
		'Tay hắn theo phản xạ sờ xuống thắt lưng tìm súng.|Chỉ có một sợi dây gai.',
		'Khốn thật. Không súng, không dao, không đường lui.',
		'Hắn mất đúng nửa giây để chấp nhận sự thật.|Nửa giây tiếp theo, hắn bắt đầu tính.',
	]),
	signal: beat('Siêu Não trở lại', [
		'Khởi động lại hoàn tất. Chào Giáo sư.',
		'Giọng nói ấy không phát ra từ đâu cả.|Nó vang lên ngay trong đầu hắn.',
		'“Ngươi cũng theo ta tới đây.” Hắn đáp trong đầu,|lưng từ từ lùi sát vào một gốc cây lớn.',
		'Thể trạng kém. Mất gần nửa lít máu,|nhịp tim một trăm sáu mươi.',
		'Đối thủ là hổ đực giống Đông Dương,|nặng chừng một trăm chín mươi ký.',
	]),
	brothers: beat('Hai người trên mỏm đá', [
		'Con hổ gầm lên, và một đàn chim|hoảng hốt vụt bay khỏi tán lá.',
		'Phía sau con thú, trên một tảng đá cao,|có hai bóng người đứng chết trân.',
		'Một gã béo mặc áo lụa ướt sũng mồ hôi.|Một gã gầy nhom khoác áo nâu nhà tu.',
		'Mặt cả hai trắng bệch như vôi.',
		'“Hồ Thơm! Đừng cử động!”|Gã béo lại hét, giọng lạc hẳn đi.',
		'Hồ Thơm. Cái tên nghe như hương hoa bưởi,|chẳng hợp chút nào với cảnh này.',
		'Khóe môi hắn nhếch lên.|Con hổ đọc nụ cười ấy như một lời thách đấu.',
	]),
	leap: beat('Cú vồ', [
		'Nó bật lên. Gần hai tạ cơ bắp rời khỏi mặt đất,|lao tới như một mũi giáo vằn vện.',
		'“Siêu Não! Tăng phản xạ!”',
		'Cảnh báo. Kích thích vượt ngưỡng sẽ gây tổn thương|cơ và thần kinh. Yêu cầu xác nhận.',
		'“Làm đi!”',
	]),
	slowTime: beat('Thế giới chậm lại', [
		'Kích thích thần kinh. Phản xạ tăng gấp đôi.',
		'Thế giới chậm lại.',
		'Con hổ vẫn đang lao tới, nhưng giờ nó trôi|như một chiếc lá rơi trong nước.',
		'Trong mắt Trần Phong, nó không còn là chúa sơn lâm.',
		'Nó chỉ là một khối lượng đang chuyển động,|có quỹ đạo và có điểm đặt lực.',
	]),
	collision: beat('Bóng qua rễ đa', ['Hắn không lùi. Hắn tiến lên.'], 19),
	injury: beat('Cái giá', [
		'Nhưng chúa sơn lâm không gục dễ như thế.',
		'Nó chồm dậy, vung vai húc ngang,|hất Trần Phong văng đi như một bao thóc.',
		'Lưng hắn đập vào thân cây,|và hắn nghe rõ một tiếng rắc nhỏ bên sườn trái.',
		'Xương sườn số sáu rạn. Không thể chữa lành.|Đề nghị kết thúc nhanh.',
		'“Câm miệng. Ta biết.”',
	]),
	silence: beat(
		'Tiếng ve tắt',
		[
			'Khu rừng nghe thấy một tiếng động trầm.',
			'Rồi một tiếng nữa. Rồi thêm một tiếng nữa.',
			'Rồi tiếng ve cũng im bặt.',
		],
		34,
	),
	aftermath: beat('Người sống sót', [
		'Khi Trần Phong buông tay, con hổ đã nằm im.',
		'Khu rừng lặng ngắt, chỉ còn hơi thở của chính hắn,|nặng và dồn dập như ống bễ lò rèn.',
		'Hắn đứng dậy, tay vẫn còn run.',
		'Thứ đang cuộn lên trong mạch máu hắn|không phải sợ hãi.',
		'Đó là cảm giác của kẻ vừa giật lại mạng sống|từ hàm răng của tự nhiên.',
	]),
	recognition: beat('Hồ Thơm?', [
		'Lá khô lạo xạo. Hai bóng người rón rén leo xuống|khỏi tảng đá, môi run bần bật.',
		'“Hồ Thơm... em giết nó thật rồi à?”|Gã béo áo lụa hỏi, giọng vẫn còn run.',
		'Trần Phong quay đầu.|Chỉ một cái liếc, cả hai cùng giật lùi một bước.',
	]),
	memory: beat('Ký ức nhà họ Hồ', [
		'Truy xuất ký ức vật chủ. Xong.',
		'Ký ức của một người khác tràn vào như nước vỡ bờ.',
		'Một mái nhà tranh ở ấp Kiên Mỹ.|Người cha Hồ Phi Phúc lúc nào cũng lo xa và nhẫn nhịn.',
		'Gã béo kia là anh cả Hồ Nhạc, buôn trầu cau,|đang trốn thuế,',
		'còn gã gầy áo nâu là anh thứ hai Hồ Lữ.',
		'Ba anh em gánh trầu đi đường tắt qua rừng|để tránh trạm thu thuế, và con hổ đã chặn đường họ.',
	]),
	choice: beat('Cậu ấy đã chọn', [
		'Mảnh ký ức cuối cùng khiến Trần Phong khựng lại.',
		'Chàng trai tên Hồ Thơm đã đẩy hai người anh|lên tảng đá,',
		'rồi một mình quay lưng đứng chắn trước con thú.',
		'Cậu ấy đã chọn đứng ở đó. Giờ đến lượt hắn.',
	]),
	name: beat('Tên trong sử sách', [
		'Tổ tiên nhà họ Hồ gốc Nghệ An, bị bắt đưa vào Nam|từ hơn một trăm năm trước, thời hai họ chúa đánh nhau.',
		'Chẳng bao lâu nữa, ba anh em này sẽ dựng cờ|ở Tây Sơn, và sử sách sẽ chép họ dưới họ Nguyễn.',
		'Người em út chính là Nguyễn Huệ, hoàng đế Quang Trung.',
		'Ông trời cho hắn chết ở thế kỷ hai mươi mốt.',
		'Rồi bắt hắn sống lại trong thân xác|vị chiến thần bất bại nhất lịch sử dân tộc.',
		'Hắn bật cười, tiếng cười khàn vang giữa rừng chiều|làm hai người anh rùng mình.',
	]),
	history: beat('Ba mốc lịch sử', [
		'Hắn nhớ lịch sử như nhớ một bản báo cáo.',
		'Nguyễn Huệ mất năm ba mươi chín tuổi,|khi sự nghiệp đang ở đỉnh cao.',
		'Mười năm sau, triều Tây Sơn tan rã.',
		'Chưa đầy bảy mươi năm sau ngày ông mất,|tàu chiến phương Tây đã nổ súng ở cửa biển Đà Nẵng.',
	]),
	numbers: beat('39 · 10 · <70', [
		'Ba mươi chín, mười, bảy mươi.',
		'Trần Phong khắc ba con số ấy vào trí nhớ|như tọa độ của ba quả mìn.',
		'Hắn sẽ gỡ từng quả một.',
	]),
	shoulder: beat('Người em không còn như trước', [
		'“Em có sao không?” Hồ Nhạc run run hỏi.|“Hay là bị ma trành theo rồi?”',
		'Ma trành là hồn ma người chết vì hổ|mà dân miền núi vẫn rỉ tai nhau.',
		'Trần Phong bước tới, vỗ mạnh lên vai ông anh cả.',
		'“Ta không sao. Chưa bao giờ tốt hơn.”',
		'Hồ Nhạc chết lặng.|Thằng em út trong nhà vừa xưng ta với anh mình.',
	]),
	request: beat('Thiên hạ nào?', [
		'“Anh Hai, anh Ba,|lột da con hổ này trước khi trời tối.”',
		'“Lột... lột để làm gì?” Hồ Lữ lắp bắp,|hai tay túm chặt vạt áo nâu.',
		'“Để mang về ấp. Thiên hạ sẽ không đi theo|một gã buôn trầu.',
		'Nhưng họ sẽ nhớ mặt kẻ tay không giết hổ.”',
		'“Thiên hạ?” Hồ Nhạc nuốt khan.|“Em đang nói thiên hạ nào?”',
		'Trần Phong nhìn xuống đồng bằng phía đông,|trải dài tới tận biển.',
	]),
	horizon: beat('Nhìn về Phú Xuân', [
		'“Ở Phú Xuân, quyền thần Trương Phúc Loan|nắm trọn quyền hành thay chúa Nguyễn,',
		'thuế má đè lên đầu dân như đá tảng.',
		'Ngoài Bắc, họ Trịnh mài gươm chờ thời.',
		'Giang sơn này đang nứt,|phải có người đứng ra hàn nó lại.”',
		'Hồ Nhạc nhìn sang Hồ Lữ, còn Hồ Lữ nhìn xuống đất.',
		'Cả hai cùng nghĩ một điều mà không ai dám nói ra.',
		'Em út của họ đã đi vào rừng,|và một người khác đã bước ra.',
	]),
	rewrite: beat('Từ hôm nay, ta cầm bút', [
		'Hắn có tri thức của ba trăm năm sau|và một bộ óc nhân tạo trong đầu.',
		'Nhưng hắn không có sắt tốt, không có xưởng,|không có lấy một người lính.',
		'Hắn chỉ có hai ông anh đang run|và một chiếc xương sườn rạn.',
		'Lịch sử đã viết xong bản nháp.|Từ hôm nay, ta cầm bút.',
	]),
	survey: beat('Nhiệm vụ đầu tiên', [
		'Khởi tạo nhiệm vụ đầu tiên. Sống sót và dựng căn cứ.',
		'Phần thưởng: quét địa chất.',
		'Quét địa chất, nghĩa là nhìn xuyên lòng đất,|tìm ra nơi có quặng, có than, có mạch nước.',
		'Thứ đầu tiên một đội quân cần chưa phải là gươm.|Là sắt.',
	]),
	returnRoad: beat('Ra khỏi bìa rừng', [
		'Khi mặt trời chạm đỉnh núi phía tây,|ba anh em ra khỏi bìa rừng.',
		'Hồ Nhạc và Hồ Lữ khiêng tấm da hổ cuộn tròn|trên đòn gánh.',
		'Trần Phong đi trước, một tay ôm bên sườn,|lưng vẫn thẳng.',
		'“Về ấp Kiên Mỹ.” “Về bây giờ à?”|Hồ Nhạc cuống lên.',
		'“Lý trưởng Xã Sừng đang chờ đòi thuế nhà mình đó em.”',
		'“Càng tốt. Đỡ mất công đi tìm.”',
	]),
	village: beat(
		'Khói bếp Kiên Mỹ',
		[
			'Cuối con đường đất đỏ, khói bếp chiều đã lên|từ những mái tranh ấp Kiên Mỹ.',
			'Chưa ai ở đó biết rằng người trở về đêm nay|không còn là Hồ Thơm mà cả ấp vẫn biết.',
		],
		23,
	),
	end: card('Hết chương một', 5),
};

export type StoryId = keyof typeof story;
export const sceneIds = Object.keys(story) as StoryId[];
export const spokenText = (text: string) => text.replaceAll('\n', ' ');
