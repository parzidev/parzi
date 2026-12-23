(() => {
  'use strict';

  // Start above the entrance and move to the right around the gallery.
  const books = {
    // Constance Garnett’s translation. https://www.gutenberg.org/files/36034/36034-h/36034-h.htm
    1: {
      cover: 'images/galata-books/01.jpg?isbn=9780241252086', coverRatio: 345 / 500,
      tr: 'Beyaz Geceler', title: 'White Nights', author: 'Fyodor Dostoevsky', subtitle: 'Memoirs of a Dreamer',
      quote: 'My God, a whole moment of happiness! Is that too little for the whole of a man’s life?'
    },
    // Parzi’s wording of the passage in Part I, chapter V.
    2: {
      cover: 'images/galata-books/02.jpg?isbn=9780553211443', coverRatio: 274 / 450,
      tr: 'Yeraltından Notlar',
      title: 'Notes from Underground', author: 'Fyodor Dostoevsky',
      quote: 'The best thing is to do nothing at all, the best thing is conscious inertia.'
    },
    // https://fluidself.org/books/fiction/the-book-of-disquiet
    3: {
      cover: 'images/galata-books/03.jpg?isbn=9780241200131', coverRatio: 326 / 500,
      tr: 'Huzursuzluğun Kitabı', lending: 'bookofdisquiet0000pess', archiveTr: 'fernando-pessoa-huzursuzlugun-kitabi',
      title: 'The Book of Disquiet', author: 'Fernando Pessoa',
      quote: 'My past is everything I failed to be.'
    },
    // https://linguaromana.byu.edu/2023/04/17/walking-with-robert-walser/
    4: {
      cover: 'images/galata-books/04.jpg?isbn=9780811219921', coverRatio: 425 / 661,
      tr: 'Yürüyüş', lending: 'walk0000wals',
      title: 'The Walk', author: 'Robert Walser',
      quote: 'I had risen up, to go home; for it was late now and everything was dark.'
    },
    // https://tehne.com/assets/i/upload/library/italo-calvino-invisible-cities-1974.pdf#page=35
    5: {
      cover: 'images/galata-books/05.jpg?isbn=9780099429838', coverRatio: 326 / 500,
      tr: 'Görünmez Kentler', lending: 'invisiblecities0000calv',
      title: 'Invisible Cities', author: 'Italo Calvino',
      quote: 'Is what you see always behind you?'
    },
    // https://www.gutenberg.org/files/1056/1056-h/1056-h.htm
    6: {
      cover: 'images/galata-books/06.jpg?isbn=9780140187724', coverRatio: 294 / 450,
      tr: 'Martin Eden', archiveTr: 'jack-london-martin-eden',
      title: 'Martin Eden', author: 'Jack London',
      quote: 'You did not know me then.'
    },
    // https://nwr-site-liner-notes.s3.amazonaws.com/80462.pdf#page=1
    7: {
      cover: 'images/galata-books/07.jpg?isbn=9780241951521', coverRatio: 307 / 500,
      tr: 'Bozkırkurdu', lending: 'steppenwo00hess',
      title: 'Steppenwolf', author: 'Hermann Hesse',
      quote: 'One day I would learn to laugh.'
    },
    // https://resources.finalsite.net/images/v1758082988/rcboeorg/uwetnupevdmyp9l5vz1d/The_Stranger_-_Albert_Camus_-_Matthew_Ward.pdf
    8: {
      cover: 'images/galata-books/08.jpg?isbn=9780679420262', coverRatio: 286 / 450,
      tr: 'Yabancı', lending: 'stranger0000camu_b4q8', archiveTr: 'albert-camus-yabanci',
      title: 'The Stranger', author: 'Albert Camus',
      quote: 'Only the words “yesterday” and “tomorrow” still had any meaning for me.'
    },
    // https://press.ici-berlin.org/doi/10.37050/ci-40/kesting_scaling-sleep.html
    9: {
      cover: 'images/galata-books/09.jpg?isbn=9780099541660', coverRatio: 331 / 500,
      tr: 'Uyuyan Adam', lending: 'thingsstoryofsix0000pere',
      title: 'A Man Asleep', author: 'Georges Perec',
      quote: 'Sometimes you walk all night, sometimes you sleep all day.'
    },
    // https://classicslaunch.org/works/hesse-demian/read/
    10: {
      cover: 'images/galata-books/10.jpg?isbn=9780143106784', coverRatio: 294 / 450,
      tr: 'Demian', lending: 'demianperennialc00herm',
      title: 'Demian', author: 'Hermann Hesse',
      quote: 'I wanted only to try to live in obedience to the promptings which came from my true self.'
    },
    // https://www.gutenberg.org/files/174/174-h/174-h.htm
    11: {
      cover: 'images/galata-books/11.jpg?isbn=9780141439570', coverRatio: 291 / 450,
      tr: 'Dorian Gray’in Portresi', archiveTr: 'dorian-grayin-portresi', adaptation: 'Graphic novel',
      title: 'The Picture of Dorian Gray', author: 'Oscar Wilde',
      quote: 'To get back one’s youth, one has merely to repeat one’s follies.'
    },
    // https://www.gutenberg.org/cache/epub/71865/pg71865-images.html
    12: {
      cover: 'images/galata-books/12.jpg?isbn=9780241341117', coverRatio: 325 / 500,
      tr: 'Mrs Dalloway',
      title: 'Mrs Dalloway', author: 'Virginia Woolf',
      quote: 'She felt very young; at the same time unspeakably aged.'
    },
    // https://www.fadedpage.com/books/20141111/html.php
    13: {
      cover: 'images/galata-books/13.jpg?isbn=9780684833637', coverRatio: 1399 / 2126,
      tr: 'Paris Bir Şenliktir', lending: 'moveablefeast0000hemi',
      title: 'A Moveable Feast', author: 'Ernest Hemingway',
      quote: 'In those days there was no money to buy books.'
    },
    // https://voca.arizona.edu/track/id/63881
    14: {
      cover: 'images/galata-books/14.jpg?isbn=9781590171998', coverRatio: 650 / 1040,
      tr: 'Stoner', lending: 'stonernovel0000will',
      title: 'Stoner', author: 'John Williams',
      quote: 'The sunlight, passing his window, shone upon the page, and he could not see what was written there.'
    },
    // The gallery windows keep books 1–14. The rest are on the circular shelves.
    15: {
      cover: 'images/galata-books/15.jpg?isbn=9781853992957', coverRatio: 420 / 659,
      tr: 'Asya', title: 'Asya', author: 'İvan Turgenyev',
      quote: 'There are feelings that lift us above the earth.'
    },
    16: {
      cover: 'images/galata-books/16.jpg?isbn=9781786891648', coverRatio: 512 / 786,
      tr: 'Tatar Çölü', title: 'The Tartar Steppe', author: 'Dino Buzzati',
      quote: 'Haven’t we perhaps arrived already?'
    },
    17: {
      cover: 'images/galata-books/17.jpg?isbn=9789750765223', coverRatio: 500 / 783,
      tr: 'Aylak Adam', title: 'The Loiterer', author: 'Yusuf Atılgan',
      quote: 'I think a person\'s name is the least relevant thing about them.'
    },
    18: {
      cover: 'images/galata-books/18.jpg?isbn=9780140445039', coverRatio: 290 / 450,
      tr: 'Genç Werther’in Acıları', title: 'The Sorrows of Young Werther', author: 'Johann Wolfgang von Goethe',
      quote: 'I examine my own being, and find there a world…'
    },
    19: {
      cover: 'images/galata-books/19.jpg?isbn=9780141180649', coverRatio: 294 / 450,
      tr: 'Açlık', title: 'Hunger', author: 'Knut Hamsun',
      quote: '…had already forgotten the very look of happiness.'
    },
    20: {
      cover: 'images/galata-books/20.jpg?isbn=9780140449877', coverRatio: 296 / 450,
      tr: 'Oblomov', title: 'Oblomov', author: 'İvan Gonçarov',
      quote: 'To-morrow, or the day after, will be soon enough.'
    },
    21: {
      cover: 'images/galata-books/21.jpg?isbn=9781851686674', coverRatio: 1399 / 2247,
      tr: 'İnsanı Tanıma Sanatı', title: 'Understanding Human Nature', author: 'Alfred Adler',
      quote: 'Since we do not find sufficient contact with our fellow men, we become their enemies.'
    },
    22: {
      cover: 'images/galata-books/22.jpg?isbn=9780345410030', coverRatio: 294 / 450,
      tr: 'İnsanların Oynadığı Oyunlar', title: 'Games People Play', author: 'Eric Berne',
      quote: 'Where is the mind when the body is here?'
    },
    23: {
      cover: 'images/galata-books/23.jpg?isbn=9780465031603', coverRatio: 600 / 899,
      tr: 'Aşkın Celladı', title: 'Love’s Executioner', author: 'Irvin D. Yalom',
      quote: 'I think my quarry is illusion.'
    },
    24: {
      cover: 'images/galata-books/24.jpg?isbn=9781892005281', coverRatio: 667 / 1000,
      tr: 'Şiddetsiz İletişim', title: 'Nonviolent Communication', author: 'Marshall B. Rosenberg',
      quote: 'One of the hardest messages for many of us to empathize with is silence.'
    },
    25: {
      cover: 'images/galata-books/25.jpg?isbn=9780767920827', coverRatio: 296 / 450,
      tr: 'Birlikte İyi Hissetmek', title: 'Feeling Good Together', author: 'David D. Burns',
      quote: 'Sometimes the attempt to solve the problem is the problem…'
    },
    26: {
      cover: 'images/galata-books/26.jpg?isbn=9780312263126', coverRatio: 668 / 1000,
      tr: 'Dijital Kale', title: 'Digital Fortress', author: 'Dan Brown',
      quote: 'She felt like an atheist coming face to face with God.'
    },
    27: {
      cover: 'images/galata-books/27.jpg?isbn=9781451627282', coverRatio: 1400 / 2128,
      tr: '11/22/63', title: '11/22/63', author: 'Stephen King',
      quote: 'We never know which lives we influence, or when, or why.'
    }
  };

  // Shelf sections are independent of the numbered windows and PDF filenames.
  const sections = [
    { first: 1, last: 20, name: 'Literature' },
    { first: 21, last: 25, name: 'Psychology & Communication' },
    { first: 26, last: 27, name: 'Favorite Novels' }
  ];
  window.GalataCatalog = Object.freeze(Object.entries(books).map(([key, book]) => {
    const id = Number(key);
    const section = sections.find(s => id >= s.first && id <= s.last)?.name;
    return Object.freeze({ id, ...book, section });
  }));
})();
