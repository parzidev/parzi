window.ROGUELIKE_SYSTEMS = [
  {
    title: "Dalgalar ve karşılaşmalar",
    entries: [
      {title: "20 dalgalık koşu", text: "Hareketi WASD veya ok tuşlarıyla yönetirsin. Silahlar menzile giren hedeflere otomatik saldırır. Dalgalar arasında malzemeyle silah ve eşya alır, seviye yükseltmesi seçersin. Esc veya Tab ile oyunu durdurup istatistiklerine ve envanterine bakabilirsin."},
      {title: "Savaş raporu", text: "Esc menüsünden, dükkândaki Dalga DPS düğmesinden veya koşu sonundan açılır. Dalga, önceki dalga ve koşu için her kaynağın toplam hasarını, boss ve diğer düşmanlara verdiği hasarı, payını, DPS değerini ve öldürme sayısını gösterir. Ölen düşmanın kalan canını aşan hasar hesaba girmez."},
      {title: "Normal dalgaların temposu", text: "Düşmanlar başlangıçta sık gelir. Dalganın %45’i ile %60’ı arasında gelişleri seyrekleşir, sonra tekrar hızlanır. Son 1,5 saniyede yeni düşman gelmez. Sahadaki düşmanlar saldırmaya devam eder."},
      {title: "Rastgele bosslar ve ikili final", text: "10. ve 15. dalgada on boss arasından birer boss, 20. dalgada birbirinden farklı iki boss çıkar. İkinci boss düştüğünde zafer hemen gelir. Süre dolduğunda canlı bossla savaş sürer ve normal düşman üretimi durur. 3, 6, 12 ve 18. dalgalarda miniboss karşılaşmaları var. Barışçı süre sonunda en az 6 normal düşmanı hayatta tutarsa miniboss çekilir ve mühür verir. 5, 9, 13 ve 17. dalgalar boss içermeyen sürü dalgalarıdır; 7 saniyelik baskıyı 3 saniyelik toparlanma izler ve geçit yön değiştirir."},
      {title: "Tehlike, sonsuz mod ve pratik", text: "Tehlike 0–5 arası seçilir. 20. dalgadan sonra sonsuza devam edebilir veya koşuyu bitirebilirsin. 25, 30 ve 35. dalgalarda sırasıyla iki, üç ve dört farklı boss gelir. 40. dalgadan itibaren her beşinci dalgada beş farklı boss grubun toplam canını eşit paylaşır. Boss Çalışması’nda on bossun her birini tam veya yarı canla başlatıp saldırılarını deneyebilirsin. Bu mod koşu ödülü vermez."},
      {title: "Dört normal düşman", text: "4. dalgadan itibaren bazı takipçiler yandan yaklaşır, menzilliler iki atış yönünü 0,6 saniye gösterir. 5. dalgadan itibaren bazı hızlı takipçiler 0,65 saniye yön gösterip ileri atılır. Elit, üstüne yürüyüp üçlü yelpaze atışı yapar. Zırhlı sözleşme düşmanları daha dayanıklıdır."}
    ]
  },
  {
    title: "Dükkân ve malzeme",
    entries: [
      {title: "Teklifler ve dalga ödülleri", text: "Her dükkânda dört teklif vardır. İstediğin teklifi kilitleyebilir, kalanları yenileyebilirsin. 5, 10 ve 15. dalga sonunda malzeme, eşya veya bir yükseltme arasından seçim yaparsın. Dalga sözleşmesi üç zırhlı düşman ekler ve dalgayı geçersen 30 malzeme verir."},
      {title: "Devir torbası", text: "Dalga sonunda toplayamadığın paralar torbaya eklenir. Sonraki düşman, torbada yeterliyse normalin iki katı para düşürür. Torbada 1 malzeme kaldığında 3’lük düşüş 4 olur ve torba boşalır. Sahte Sikke, yeni yerde kalan paranın devrini kapatır."},
      {title: "Ağaçlar, tohumlar ve kutular", text: "Ağaçlar para ve iyileştirme tohumu bırakır. Kutu çıkma şansı 0 şansta %20, 100 şansta %40 ve en fazla %75’tir. Topladığın kutular dalga bitince dükkânda açılır."},
      {title: "Kutu riski ve büyük kutu", text: "Kutudan çıkan eşyayı alabilir veya bir üst kademe için riske atabilirsin. Başarı oranı 0 şansta ilk iki kademede %70, III’ten IV’e %62’dir ve düğmenin üstünde yazar. Kaybedersen eşya yanar. Her kutu %5 ihtimalle büyük kutu çıkar ve IV. kademeden üç eşya gösterir. Üst üste 11 kutuda çıkmadıysa 12. kutu kesin büyük kutudur. Lanetli eşyayı almadan bırakabilirsin."},
      {title: "Güç çiçeği", text: "3. dalgadan sonra boss, miniboss ve sürü olmayan dalgalarda %30 ihtimalle açar ve 8 saniye yerde kalır. Üstüne basınca 10 saniye boyunca hasarın iki katına çıkar."},
      {title: "İki harita", text: "Bostan 1–5 ve 11–15. dalgalarda, meyve bahçesi 6–10 ve 16–20. dalgalarda gelir. Oynanabilir alan ikisinde aynıdır."},
      {title: "Emanet ve silah eşleştirme", text: "Emanet Etiketi ile Seken Tohum, Spor Pelerini veya Çiy Çanı’nı bir dalga deneyebilirsin. Örneğin 40 malzemelik eşyayı 10’a denersin. Tutmak istersen sonraki dükkânda 30 daha ödersin. Nöbet Mandalı ile aynı menüden bir kurucu ve bir eş silah seçebilir, sonraki dükkânda rollerini değiştirebilirsin."},
      {title: "Lanet işlemleri", text: "Çatlak Saksı’yı kırmak, Tek Diş ile tutulacak silahı seçmek, Kanlı Etiket ile azami can karşılığı eşya almak ve Hasat Rehni ile bir silahı IV. kademeye çıkarmak dükkândaki Lanet İşlemleri üzerinden yapılır."}
    ]
  },
  {
    title: "Silahlar ve savaş",
    entries: [
      {title: "Kademe ve ücretli yükseltme", text: "Aynı silahın aynı kademedeki iki kopyasını bir üst kademeye birleştirebilirsin. Ücretli yükseltme bir, iki ve üç kademe sıçrama için sırasıyla %50, %25 ve %10 başarı şansı verir. Başarısızlıkta ücret ve silah gider. Bir dalga kullan rününü seçtiysen silahı hedef kademede bir dalga daha kullanırsın. Ücret dalgayla ve aynı dükkândaki her denemeyle artar. Kumarbazın Çekirdeği olasılıkları ikiye katlar, kayıpta aynı kademeden bir silah daha alabilir. Onuncu deneme rününü seçtiysen koşudaki her 10. ücretli deneme garantilidir."},
      {title: "Menzil, aileler ve hız", text: "Menzil ayrı bir stat olarak satın alınır. Silah menzil dışındaki hedefe ateş etmez. Aynı aileden birkaç silah taşıdığında İlkel canı, Hassas kritiği, Silahsız kaçınmayı ve Alet mühendisliği artırır. Silahın kademesi yükseldikçe saldırıları hızlanır. Çok sık tekrar eden atış sesleri sınırlanır."},
      {title: "Taret kurulumu ve menzil", text: "Her İngiliz Anahtarı, dalga başında kendi kademesinde bir taret kurar. Birleştir düğmesinde yeni taretin saldırısını ve sonraki dalganın türünü görebilirsin. Dükkândan alınan taretler de her dalga başında yeniden kurulur. Taret hasarı mühendislikle artar. IV. kademe taret kalabalığı hedefler ve bombası 125 birim yarıçapta patlar. Barut Kabağı, patlayıcı taretin bomba hasarını her pozitif mühendislik puanı için ayrıca %4 artırır. Her +10 Menzil, Kademe I ile Ağaç Tareti’ne +15, Kademe II–IV’e +10 menzil verir."},
      {title: "Savaş etkileşimleri", text: "Çapa veya Bıçak ile işaretlenen düşmana tohum atmak alan patlaması çıkarır. Çapa’nın sporu alevle yayılır. İtme Eli’nin köklediği hedefe Diken veya Diken Mızrağı daha sert vurur. Mermi izleri, isabet parlamaları ve ölüm efektleri saldırıları ayırt etmeyi kolaylaştırır."}
    ]
  },
  {
    title: "Rünler, görünüm ve kayıtlar",
    entries: [
      {title: "Dört yol ayrımı", text: "Altı kök bir halkada durur: Adım, Tohum, Bahçe, Hasat, Yankı ve Can. Her kök yalnız iki komşusuyla birleşir. İlk dükkânda kökünü, 3. dalgadan sonra kesişimini, 6. dalgadan sonra ana rününü, 10. dalgadan sonra son biçimini seçersin. Seçmediğin taraf o koşu için kapanır. Deneyim rün puanı, minibosslar 4, ana bosslar 8 mühür verir. İlk dükkânda kök alırsan ilk miniboss ödülünden 1 mühür düşer."},
      {title: "Altı kesişim", text: "Silahsız Ordu bütün silahlarını alır ve yerine kalıcı filizler verir. Kök Sal yürürken silahlarını susturur, durduğunda kaybettiğin hızı saldırı hızına çevirir. Altın Bahçe yalnız bahçedeki malzemeyi toplar ve her yığınla güçlenir. Çifte ya da Hiç’te dükkân eşyalarını bahisle alırsın. Kan Motoru silahlarını yavaşlatır, can kaybettiğinde hepsini bir anda ateşler. Kan İzi azami canını yarıya indirir, izlerin düşmandan can çeker."},
      {title: "Yan yol", text: "8. dalgadan sonra bedelsiz bir seçim daha yaparsın: kahramanının kendi yolu, kurtuluş, silah yükseltme, eşya cezaları veya Delici Dal. Arınma eşya stat cezalarını o koşuda kaldırır. Yük Gücü ceza taşırken doğrudan isabetlerden diken patlaması üretir. Delici Dal, aynı merminin art arda vurduğu hedeflerin arasına gecikmeli bir hasar hattı bırakır. Seçimini değiştiremezsin."},
      {title: "Görünüm ve saldırı pozları", text: "Sebze karakterlerin kendi gövde ve başlıkları var. Giyilebilir eşyalar takıldıkları yuvada görünür. Bir yuvayı ilk dolduran eşya görünümü belirler. Düşman ve bosslar yönlerine göre çizilir. On bossun her biri hazırlık, vuruş ve toparlanma için ayrı saldırı pozları kullanır."},
      {title: "Koşu sonu", text: "Sonuç ekranında koşunun bittiği dalgayı, öldüren darbeyi, kalan boss canını, gelir ve harcamayı, silahların verdiği hasarı görebilirsin. Kapattığın yollar ve her birinde ulaştığın en iyi dalga listelenir. Oradan dene düğmesi aynı karakterle yeni koşu açıp o yolu ağaçta işaretler. Yenilgide son 20 kayıt içindeki aynı karakter, tehlike ve modla tamamladığın en yüksek önceki dalga ve koşuna göre bir seçenek gösterilir. Üstteki çubuk koşunun ne kadarının kaldığını gösterir. R tuşuyla aynı başlangıç seçimleriyle yeni koşu açabilirsin. Oyun içinde R’yi 0,6 saniye basılı tutman gerekir."}
    ]
  }
];
