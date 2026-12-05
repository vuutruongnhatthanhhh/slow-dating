export const genders = ["male", "female"] as const;
export type Gender = (typeof genders)[number];

export const characters = {
  female: { label: "Nữ", boat: "/art/boat-female.webp", portrait: "/art/portrait-female.webp" },
  male: { label: "Nam", boat: "/art/boat-male.webp", portrait: "/art/portrait-male.webp" },
} satisfies Record<Gender, { label: string; boat: string; portrait: string }>;

type LetterEntry = [topic: string, title: string, body: string];

const sampleLetters: Record<Gender, LetterEntry[]> = {
  female: [
    ["Những điều nhỏ", "Một ngày rất bình thường", "Chiều nay mình mua được một quả đào rất thơm. Trên đường mang về, mình đi chậm hơn mọi ngày vì muốn mùi đào ở lại lâu thêm một chút. Dạo này mình đang học cách để những chuyện bé xíu cũng đủ làm nên một ngày vui. Bạn có niềm vui bé xíu nào muốn kể không?"],
    ["Thành phố", "Sau cơn mưa", "Con hẻm nhà mình có một quán sách cũ. Sau mưa, cô chủ mang những cuốn hơi ẩm ra hong. Mình ghé vào treo hộ cô mấy tấm bưu thiếp và đi ra với một cuốn sách chưa từng nghe tên. Chắc mai mình lại đi ngang qua."],
    ["Ký ức", "Một thói quen của bà", "Bà mình hay gõ hai cái lên nắp nồi rồi mới mở, kể cả lúc nồi trống. Hồi nhỏ mình nghĩ đó là để báo cho cơm biết. Bây giờ mỗi khi nấu ở nhà một mình, mình vẫn gõ hai cái rồi mở ra."],
    ["Âm nhạc", "Bài hát số bảy", "Hồi đi học, mình nghe đi nghe lại bài số bảy trong một chiếc CD chép tay. Năm ngoái tình cờ nghe thấy nó ở tiệm bánh, mình đứng yên giữa hàng người chọn bánh một lúc. Chẳng nhớ lời, nhưng nhớ rất rõ cái áo khoác mình hay mặc năm đó."],
    ["Sở thích", "Một chậu húng quế", "Mình trồng một chậu húng quế cạnh cửa sổ. Mỗi lần tưới lại ngắt một lá, vò nhẹ giữa hai đầu ngón tay. Sau ba tháng mình vẫn chỉ có đúng một chậu, nhưng lần đầu trong đời mình thấy một cái cây sống cùng mình qua hết mùa nóng."],
    ["Gia đình", "Tấm ảnh hơi nhòe", "Mẹ chụp mình đứng cạnh gốc bằng lăng hôm mình chuyển nhà. Ảnh bị nhòe vì cả hai đứa cười. Trong điện thoại còn vài tấm đẹp hơn, nhưng mình cứ mở đúng tấm ấy ra xem."],
    ["Thay đổi", "Ngày đầu dậy sớm", "Sáu giờ sáng mình ra ban công, lần đầu tiên sau nhiều tháng. Hóa ra tầng dưới có người hay tưới dàn hoa giấy sớm, và tầng trên có người bật radio. Mình đã ở đây một năm mà hôm nay mới biết."],
    ["Mong muốn", "Quán ăn cho hai người", "Có một quán mì mình thích đến mức mỗi lần vào đều gọi đúng một món. Lần tới muốn dẫn ai đó tới, để người ấy gọi món khác rồi mình xin thử một miếng. Không biết sao nghĩ đến chuyện đó mình vui cả buổi."],
    ["Những điều nhỏ", "Hai chiếc cốc lệch nhau", "Mình mua hai chiếc cốc gốm ở chợ. Chiếc thấp dùng để uống trà, chiếc cao hay để bút. Hôm có bạn ghé, tự nhiên bút bị đổ hết ra bàn vì mình nhớ ra cả hai chiếc vốn đều để uống trà."],
    ["Lắng nghe", "Chuyện kể dở", "Mình thích những cuộc nói chuyện có thể dừng giữa chừng để lắng nghe mưa, rồi lúc mưa nhỏ đi lại nhớ ra đang nói đến đâu. Cũng có khi quên mất. Có chuyện mình nghĩ kể nửa chừng là vừa đủ."],
    ["Ngày nghỉ", "Một vé tàu", "Cuối tuần mình tự mua vé tàu đi một ga gần nhà. Đến nơi chẳng đi đâu nhiều, chỉ uống cà phê rồi đợi chuyến về. Vẫn là một trong những ngày nghỉ mình thích nhất năm nay."],
    ["Ký ức", "Cây bút mực xanh", "Hôm dọn ngăn kéo mình tìm thấy cây bút ngày trước hay dùng viết thư cho bạn cùng lớp. Mở ra mực đã khô. Mình đặt nó cạnh cuốn sổ mới, như để nhắc mình lâu rồi chưa viết thư cho ai bằng tay."],
  ],
  male: [
    ["Ngày nghỉ", "Không đặt báo thức", "Sáng Chủ nhật mình ăn bánh mì ngoài hiên, để máy giặt chạy và nhìn một con mèo leo lên bức tường bên kia đường. Chẳng có kế hoạch gì. Lâu rồi mình mới lại thấy một buổi sáng dài như thế."],
    ["Gia đình", "Nồi canh chua của ba", "Ba gọi điện bảo cứ nhắm chừng mà nêm, đến lúc làm thì gọi lại ba nếm hộ qua màn hình. Hai ba con cùng cười. Nồi canh cuối cùng ngon theo một cách hơi khác, mình nghĩ lần sau sẽ làm lại."],
    ["Mong muốn", "Đi chung một đoạn", "Mình hay đi bộ về nhà sau giờ làm, qua một tiệm hoa và một tiệm sửa đồng hồ. Nếu một ngày có người đi chung, mình muốn rủ họ dừng ở cả hai tiệm, dù tuần đó chẳng có gì cần sửa hay mua."],
    ["Những điều nhỏ", "Túi quýt cuối mùa", "Chú hàng trái cây bỏ thêm một quả quýt vào túi, bảo quả này xấu mã nhưng ngọt nhất. Về nhà mình ăn thử quả ấy trước. Hóa ra chú nói đúng. Tuần sau mình muốn quay lại báo chú biết."],
    ["Ký ức", "Sân bóng sau giờ học", "Cái sân cũ bây giờ thành bãi xe. Chiều qua mình ngang qua vẫn theo thói quen ngó xem hôm nay ai tới trước. Mình nghĩ sẽ nhắn cho mấy đứa bạn cũ, rủ tụi nó đi uống nước một bữa."],
    ["Sở thích", "Thử làm bánh", "Chiếc bánh đầu tay của mình cháy ở cạnh và xẹp giữa. Người bạn đến ăn xin mang về phần rìa vì bảo nó giòn. Trước lúc ấy mình định lần sau mua bánh sẵn. Giờ thì muốn thử nướng thêm một mẻ."],
    ["Thành phố", "Trạm xe buýt cũ", "Có một cụ hay ngồi cạnh mình ở trạm xe buýt. Cả hai chưa từng hỏi tên, chỉ nói về trời mưa, xe đến trễ và cây sau lưng đã nhú lá. Tuần này cụ mang theo hai quả táo và đưa mình một quả."],
    ["Thay đổi", "Trồng một cái cây", "Mình đổi hướng bàn làm việc, lần đầu thấy nắng chiếu tới chỗ ngồi vào tầm ba giờ. Thế là mua một cây nhỏ về đặt ở đó. Từ hôm ấy đến giờ, cứ ba giờ là mình đứng lên đi lấy nước cho cả hai."],
    ["Âm nhạc", "Một bản nhạc chưa xong", "Mình có đoạn nhạc chỉ dài hai mươi giây, thu bằng điện thoại cách đây bốn năm. Có người bảo nên viết tiếp. Mình vẫn giữ nguyên, vì trong bản đó còn nghe được tiếng bạn cười phía sau lúc mình bấm nhầm nốt."],
    ["Lắng nghe", "Ngày ít lời", "Có hôm đi làm về mình chẳng biết kể gì, dù trong đầu vẫn đầy chuyện. Một người bạn nhắn hình bữa tối của họ, mình gửi lại hình chén canh. Thế là đủ để cái ngày ít lời ấy dễ chịu hơn."],
    ["Mong muốn", "Một chiều ở hiệu sách", "Mình muốn thử hẹn ai đó ở hiệu sách, mỗi người chọn hộ người kia một cuốn. Mình tò mò xem nếu chỉ trò chuyện mười phút, một người lạ sẽ chọn cho mình câu chuyện như thế nào."],
    ["Ngày nghỉ", "Lên chuyến xe sớm", "Sáng nay lên chuyến xe sớm, mình ngồi được hàng ghế đầu và thấy mặt trời lên trên mặt sông. Nếu hôm đó ngủ thêm mười phút chắc đã lỡ. Lần tới trời đẹp, mình sẽ thử lại."],
  ],
};

const extraLetters: LetterEntry[] = [
    ["Những điều nhỏ", "Một bình hoa dại", "Trên đường về mình nhặt được mấy cành hoa rụng ngoài tiệm. Về cắm trong chai nước cũ, đặt cạnh cửa sổ. Sáng nay có cành rũ xuống mà một nụ nhỏ bên cạnh lại vừa nở."],
    ["Sở thích", "Học đan để bớt vội", "Mình mới học đan. Suốt tối qua làm được ba hàng rồi tháo hết vì sợi len bị rối. Lúc cuộn lại, nhận ra cả tiếng đồng hồ chẳng nghĩ gì đến công việc. Mai mình vẫn sẽ ngồi đan tiếp."],
    ["Lắng nghe", "Ở yên một lát", "Có lần bạn ghé nhà, tụi mình ngồi mỗi người đọc một cuốn sách, thỉnh thoảng đưa nhau hộp bánh. Lúc về bạn nhắn là hôm nay nói chuyện vui ghê. Mình hiểu vì sao bạn nói vậy."],
    ["Thay đổi", "Một kiểu tóc mới", "Mình lên lịch cắt tóc rồi hủy ba lần. Lần thứ tư còn mang theo cái mũ để đội về. Rốt cuộc mình đi bộ thêm hai vòng phố vì muốn nhìn mái tóc mới ở các cửa kính. Cái mũ vẫn nằm trong túi."],
    ["Thành phố", "Ánh đèn tiệm bánh", "Tối làm về, mình hay đi vòng qua tiệm bánh để nhìn đèn trong bếp. Có hôm người làm bánh giơ tay chào. Từ đó mình cũng chào lại, kể cả khi hai đứa chẳng mua bán gì với nhau."],
    ["Ký ức", "Ngăn kéo đựng vé", "Mình bỏ vé xem phim vào một ngăn kéo. Sau một thời gian chữ mờ hết, nhưng vẫn phân biệt được buổi nào đi chung với ai nhờ cách mỗi người gấp tấm vé trước khi đưa mình cất."],
    ["Âm nhạc", "Hát bằng giọng của mình", "Tối qua cả nhóm hát ở nhà bạn. Đến lượt mình, mình chọn bài vẫn thường hát khi rửa bát. Giữa bài có người quay sang hát bè. Lần đầu tiên mình nghe bài đó có bè, mà từ giờ chắc hát một mình sẽ thấy thiếu."],
    ["Ngày nghỉ", "Một góc bảo tàng", "Mình đến bảo tàng vào buổi trưa và chỉ xem kỹ một bức tranh. Trong tranh có một cái ghế trống đặt cạnh cửa sổ. Chẳng hiểu sao mình đứng ở đó rất lâu, như thể người vừa rời ghế sắp quay lại."],
    ["Mong muốn", "Rủ nhau đi chợ", "Đi chợ với người mới quen chắc thú vị. Mình muốn biết họ sẽ cầm bó rau nào lên, có nhớ mang túi không, có gặp cô chú quen ở chợ và dừng lại nói một câu nào đó vui vui không."],
    ["Gia đình", "Bữa cơm muộn", "Về muộn, mình thấy trên bàn có một tô cơm đậy bằng cái đĩa. Dưới đĩa là mẩu giấy viết mỗi chữ “hâm”. Mình ngồi ăn và nghĩ chắc mình cũng nên để phần ai đó một tô cơm vào một hôm họ về muộn."],
    ["Sở thích", "Đổi sách lấy sách", "Có một tủ sách nhỏ cạnh nhà văn hóa, ai thích có thể lấy một cuốn và để lại một cuốn. Hôm nay mình mang cuốn yêu thích tới, kẹp một mẩu giấy đánh dấu đoạn hay nhất. Chưa biết ai sẽ đọc tiếp, mới nghĩ thôi đã vui."],
    ["Ký ức", "Chiếc ô kẻ sọc", "Có người từng che ô giúp mình qua một đoạn đường rất ngắn. Trời mưa to đến mức hai đứa vẫn ướt một bên vai. Mình quên gần hết hôm đó mình đi đâu, nhưng vẫn nhớ chiếc ô kẻ sọc xanh trắng."],
];

export const letters = genders.flatMap((gender) =>
  [...sampleLetters[gender], ...extraLetters.slice(gender === "male" ? 0 : 6, gender === "male" ? 6 : 12)].map(([topic, title, body], index) => ({
    id: `${gender}-${index + 1}`,
    gender,
    topic,
    title,
    body,
  })),
);

export type Letter = (typeof letters)[number];
