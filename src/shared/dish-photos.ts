// Starter dish photos in public/dishes/<id>.jpg, all from Wikimedia Commons under licences that allow reuse.
// Each one is credited on its recipe page.

export type PhotoCredit = { artist: string; license: string; source: string };

export const DISH_PHOTOS: Record<string, PhotoCredit> = {
  "aloo-gobi": {
    "artist": "Uploaded by Canterel",
    "license": "CC BY-SA 2.0",
    "source": "https://commons.wikimedia.org/wiki/File:Aloo_gobi.jpg"
  },
  "aloo-paratha": {
    "artist": "Mahi Tatavarty",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:%22Amazing_Aloo_Paratha_and_Lovely_Lassi%22.jpg"
  },
  "baingan-bharta": {
    "artist": "Voltmetro",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:2025-04-07_-_Baingan_bharta.jpg"
  },
  "bhindi-masala": {
    "artist": "Monali.mishra",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Bhindi_Masala.jpg"
  },
  "chana-masala": {
    "artist": "Parzeus",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Chana_Masala_in_Paul%C3%ADnia,_2023-10-16.jpg"
  },
  "chilli-paneer": {
    "artist": "Gpkp",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Paneer_Chilli,_Bengaluru_(2026)_02.jpg"
  },
  "dal-tadka": {
    "artist": "AugustineKajur",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Dal_Tadka-Delhi.jpg"
  },
  "egg-bhurji": {
    "artist": "Cloud2225",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Egg_bhurji_with_pav_and_a_slice_of_mango.jpg"
  },
  "hakka-noodles": {
    "artist": "SGUae",
    "license": "CC BY 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Tasty_hakka_noodles_image.jpg"
  },
  "handvo": {
    "artist": "Dkgohil",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Handavo3.jpg"
  },
  "kadhi-pakora": {
    "artist": "Ams4wiki",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Kadhi_Pakora.jpg"
  },
  "khichdi-kadhi": {
    "artist": "Dkgohil",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Masala_Khichadi.jpg"
  },
  "lemon-rice": {
    "artist": "Ganesh Gore",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Lemon_Rice_in_Kerala.jpg"
  },
  "masala-dosa": {
    "artist": "Marajozkee",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Masala_dosa_01.jpg"
  },
  "matar-mushroom": {
    "artist": "Hrishikes",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Matar_mushroom.jpg"
  },
  "misal-pav": {
    "artist": "Ankushkr2020",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Kolhapuri_Misal_Pav.jpg"
  },
  "palak-paneer": {
    "artist": "Daniel Zemans",
    "license": "CC BY 2.0",
    "source": "https://commons.wikimedia.org/wiki/File:Palak_Paneer_curry_on_plate.jpg"
  },
  "paneer-butter-masala": {
    "artist": "Gannu03",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Paneer_butter_masala_2.jpg"
  },
  "pav-bhaji": {
    "artist": "Nundhaa",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Pav_Bhaji_at_Home.JPG"
  },
  "poha": {
    "artist": "Gannu03",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Poha_4.jpg"
  },
  "rajma-chawal": {
    "artist": "Shreya151994",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Rajma_Chawal_by_Rama_Bhave.jpg"
  },
  "sambar-rice": {
    "artist": "Essh2981",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Rice-sambar-salad.jpg"
  },
  "sev-tameta": {
    "artist": "Gautam Parmar22",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Sev_tameta_nu_shak.jpg"
  },
  "thepla": {
    "artist": "Rocky231293",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Thepla_main.jpg"
  },
  "upma": {
    "artist": "Intodustin",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Upma_South_India.JPG"
  },
  "vada-pav": {
    "artist": "Sharvarism",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Crunchy_Crispy_Vada_pav.jpg"
  },
  "veg-biryani": {
    "artist": "Thesmellofearthafterrain",
    "license": "CC BY-SA 4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Vegetable_Biryani_002.JPG"
  }
};
