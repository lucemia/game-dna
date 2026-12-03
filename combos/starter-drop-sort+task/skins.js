/* P-02 drop-sort: the three shipped skins, as plain data (no code). A skin is everything a brand changes: items and the
 * bin each belongs to, bin labels and colours, the label plate and mouth on each bin picture, the palette, the brand
 * name and mark, and the copy. Art keys point into window.GameDNA_DropSortArt[<skin id>] (art/<skin>-art.js).
 * "Pipfizz" and "Loopkin" are invented brands for demonstration; they are not real companies.
 * The juice jars are swapped on purpose (critic r1): the citrus jar is the yellow one with the lime-teal rim, the tropical jar the orange one.
 * plate = [centre x, centre y, width, height] as fractions of the bin picture; mouth = the opening's y fraction. */
window.GameDNA_DropSortSkins = {
  market: {
    id: 'market', name: 'Market Morning', brand: null,
    palette: { ink: '#43301f', paper: '#fff8ec', panel: '#fff8ec', edge: '#d8bf98', accent: '#e07a35', good: '#3f9a55', bad: '#d4473a', sky: '#cfe6ee', ground: '#b9834f' },
    backdrop: 'market.backdrop',
    bins: [
      { id: 'fruit', label: 'Fruit', color: '#7a9a55', art: 'market.bin.fruit', plate: [0.5, 0.625, 0.46, 0.22], mouth: 0.17 },
      { id: 'veg', label: 'Veggies', color: '#c98a3c', art: 'market.bin.veg', plate: [0.49, 0.65, 0.46, 0.2], mouth: 0.2 },
      { id: 'bakery', label: 'Bakery', color: '#c8613a', art: 'market.bin.bakery', plate: [0.5, 0.64, 0.46, 0.22], mouth: 0.17 }
    ],
    items: [
      { id: 'apple', name: 'Apple', bin: 'fruit', art: 'market.item.apple' },
      { id: 'pear', name: 'Pear', bin: 'fruit', art: 'market.item.pear' },
      { id: 'grapes', name: 'Grapes', bin: 'fruit', art: 'market.item.grapes' },
      { id: 'carrot', name: 'Carrot', bin: 'veg', art: 'market.item.carrot' },
      { id: 'broccoli', name: 'Broccoli', bin: 'veg', art: 'market.item.broccoli' },
      { id: 'eggplant', name: 'Eggplant', bin: 'veg', art: 'market.item.eggplant' },
      { id: 'bread', name: 'Bread', bin: 'bakery', art: 'market.item.bread' },
      { id: 'croissant', name: 'Croissant', bin: 'bakery', art: 'market.item.croissant' },
      { id: 'pretzel', name: 'Pretzel', bin: 'bakery', art: 'market.item.pretzel' }
    ],
    copy: { title: 'Market Morning', tagline: 'Stock the stall before the bell!', how: 'Swipe or tap the right crate', win: 'Stall stocked!', lose: 'What a mix-up!' }
  },
  juice: {
    id: 'juice', name: 'Pipfizz Juice Stand',
    brand: { name: 'Pipfizz', kind: 'Juice Stand', mark: 'drop', colors: ['#ff6b57', '#1fa7a0', '#ffd25a'] },
    palette: { ink: '#3a2433', paper: '#fff7ef', panel: '#fff7ef', edge: '#f2b9a6', accent: '#ff6b57', good: '#1fa7a0', bad: '#d93f5b', sky: '#9fe0ef', ground: '#f0c79a' },
    backdrop: 'juice.backdrop',
    bins: [
      { id: 'citrus', label: 'Citrus', color: '#e3b51c', art: 'juice.bin.tropical', plate: [0.51, 0.7, 0.62, 0.22], mouth: 0.08 },
      { id: 'berry', label: 'Berry', color: '#c8326a', art: 'juice.bin.berry', plate: [0.51, 0.7, 0.62, 0.22], mouth: 0.08 },
      { id: 'tropical', label: 'Tropical', color: '#f28a1e', art: 'juice.bin.citrus', plate: [0.51, 0.7, 0.62, 0.22], mouth: 0.08 }
    ],
    items: [
      { id: 'orange', name: 'Orange', bin: 'citrus', art: 'juice.item.orange' },
      { id: 'lemon', name: 'Lemon', bin: 'citrus', art: 'juice.item.lemon' },
      { id: 'lime', name: 'Lime', bin: 'citrus', art: 'juice.item.lime' },
      { id: 'strawberry', name: 'Strawberry', bin: 'berry', art: 'juice.item.strawberry' },
      { id: 'blueberry', name: 'Blueberries', bin: 'berry', art: 'juice.item.blueberry' },
      { id: 'raspberry', name: 'Raspberry', bin: 'berry', art: 'juice.item.raspberry' },
      { id: 'pineapple', name: 'Pineapple', bin: 'tropical', art: 'juice.item.pineapple' },
      { id: 'mango', name: 'Mango', bin: 'tropical', art: 'juice.item.mango' },
      { id: 'kiwi', name: 'Kiwi', bin: 'tropical', art: 'juice.item.kiwi' }
    ],
    copy: { title: 'Pipfizz Juice Stand', tagline: 'Blend the perfect summer jar!', how: 'Swipe or tap the right jar', win: 'Juice-tastic!', lose: 'Pulp fiction!' }
  },
  recycle: {
    id: 'recycle', name: 'Loopkin Recycling Drive',
    brand: { name: 'Loopkin', kind: 'Recycling Drive', mark: 'loop', colors: ['#2f9e6a', '#3b78c4', '#f2c230'] },
    palette: { ink: '#203238', paper: '#f6fbf4', panel: '#f6fbf4', edge: '#a9cdb4', accent: '#2f9e6a', good: '#2f9e6a', bad: '#d8473b', sky: '#cde8f4', ground: '#c9b79c' },
    backdrop: 'recycle.backdrop',
    bins: [
      { id: 'paper', label: 'Paper', color: '#3b78c4', art: 'recycle.bin.paper', plate: [0.5, 0.64, 0.6, 0.16], mouth: 0.37 },
      { id: 'plastic', label: 'Plastic', color: '#e5b625', art: 'recycle.bin.plastic', plate: [0.5, 0.64, 0.6, 0.16], mouth: 0.37 },
      { id: 'glass', label: 'Glass', color: '#5a9e35', art: 'recycle.bin.glass', plate: [0.5, 0.64, 0.6, 0.16], mouth: 0.37 },
      { id: 'metal', label: 'Metal', color: '#6b7280', art: 'recycle.bin.metal', plate: [0.5, 0.64, 0.6, 0.16], mouth: 0.37 }
    ],
    items: [
      { id: 'newspaper', name: 'Newspaper', bin: 'paper', art: 'recycle.item.newspaper' },
      { id: 'carton', name: 'Box', bin: 'paper', art: 'recycle.item.carton' },
      { id: 'bottle', name: 'Bottle', bin: 'plastic', art: 'recycle.item.bottle' },
      { id: 'jug', name: 'Jug', bin: 'plastic', art: 'recycle.item.jug' },
      { id: 'glass-bottle', name: 'Glass bottle', bin: 'glass', art: 'recycle.item.glass-bottle' },
      { id: 'jar', name: 'Jar', bin: 'glass', art: 'recycle.item.jar' },
      { id: 'tin', name: 'Tin can', bin: 'metal', art: 'recycle.item.tin' },
      { id: 'can', name: 'Drink can', bin: 'metal', art: 'recycle.item.can' }
    ],
    copy: { title: 'Loopkin Recycling Drive', tagline: 'Every bottle back in the loop!', how: 'Swipe or tap the right bin', win: 'Loop closed!', lose: 'Bin there, mixed that!' }
  }
};
