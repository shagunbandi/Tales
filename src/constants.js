export const COLOR_PALETTE = [
  // Darks
  { name: "Black", color: "#000000" },
  { name: "Oxford Blue", color: "#002147" },
  { name: "Slate Gray", color: "#708090" },
  { name: "Steel Blue", color: "#4682B4" },
  { name: "Sky Blue", color: "#87CEEB" },
  { name: "Pastel Green", color: "#77DD77" },
  { name: "Seafoam Green", color: "#9FE2BF" },
  { name: "Pale Turquoise", color: "#AFEEEE" },
  { name: "Pastel Blue", color: "#BFD8FF" },
  { name: "Light Steel Blue", color: "#B0C4DE" },
  { name: "Powder Blue", color: "#B0E0E6" },
  { name: "Lavender Mist", color: "#E6E6FA" },
  { name: "Thistle", color: "#D8BFD8" },
  { name: "Pale Lavender", color: "#E7D6F7" },

  // Mids
  { name: "Powder Gray", color: "#E9ECEF" },
  { name: "Sky Gray-Blue", color: "#E3F2FD" },
  { name: "Light Cyan", color: "#E0FFFF" },
  { name: "Light Khaki", color: "#F0E68C" },
  { name: "Pale Goldenrod", color: "#EEE8AA" },
  { name: "Light Pink", color: "#FFB6C1" },
  { name: "Light Coral", color: "#F08080" },
  { name: "Powder Pink", color: "#FADADD" },
  { name: "Blush Pink", color: "#F9E0E8" },

  // Lights and Pastels
  { name: "Honeydew", color: "#F0FFF0" },
  { name: "Alice Blue", color: "#F0F8FF" },
  { name: "Mint Cream", color: "#F5FFFA" },
  { name: "Old Lace", color: "#FDF5E6" },
  { name: "Cornsilk", color: "#FFF8DC" },
  { name: "Antique White", color: "#FAEBD7" },
  { name: "Cream", color: "#FFF8E1" },
  { name: "Peach Puff", color: "#FFDAB9" },
  { name: "Papaya Whip", color: "#FFEFD5" },
  { name: "Soft Apricot", color: "#FFDAB9" },
  { name: "Light Peach", color: "#FFE5B4" },
  { name: "Misty Rose", color: "#FFE4E1" },
  { name: "Lavender Blush", color: "#FFF0F5" },
  { name: "Lemon Chiffon", color: "#FFFACD" },
  { name: "Seashell", color: "#FFF5EE" },
  { name: "White", color: "#FFFFFF" },
];

export const ORIENTATION_LABELS = {
  landscape: "Landscape",
  portrait: "Portrait",
};

export const DEFAULT_SETTINGS = {
  pageSize: "a4",
  orientation: "landscape",
  imageQuality: 0.9,
  maxNumberOfPages: 4,
  imagesPerPage: 10,
  pictureBorderWidth: 0, // mm gap between pictures on a page
  pageBorderWidth: 0, // mm frame on the enabled sides of a page
};

export const SUPPORTED_FORMATS = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];
