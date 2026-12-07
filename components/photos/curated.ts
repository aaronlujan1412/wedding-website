import type { GalleryPhoto } from "./types";

// Already web-sized in public/media, so each tile shows the photo itself.
const ours: Omit<GalleryPhoto, "kind" | "thumb">[] = [
  {
    src: "/media/RavenAndBeastboy.jpg",
    width: 436,
    height: 862,
    alt: "Aaron and Savea dressed as Beast Boy and Raven",
  },
  {
    src: "/media/RaveLove.jpg",
    width: 768,
    height: 879,
    alt: "Aaron and Savea at the Halloween rave where they met",
  },
  {
    src: "/media/LongDistance.jpg",
    width: 837,
    height: 2046,
    alt: "Aaron and Savea on a video call between Utah and Washington",
  },
  {
    src: "/media/ChristmasLove.jpg",
    width: 2000,
    height: 1500,
    alt: "Aaron and Savea at Christmas",
  },
  {
    src: "/media/ChristmasSilly.jpg",
    width: 2000,
    height: 1125,
    alt: "Aaron and Savea being silly at Christmas",
  },
  {
    src: "/media/HuggingInForest.jpg",
    width: 2560,
    height: 1707,
    alt: "Aaron and Savea hugging in a forest",
  },
  {
    src: "/media/FamilyTogether.jpg",
    width: 1500,
    height: 2000,
    alt: "Aaron, Savea and Daniel together",
  },
  {
    src: "/media/UnderTheAppleTree.jpg",
    width: 967,
    height: 608,
    alt: "Aaron proposing to Savea under Granny's apple tree",
  },
  {
    src: "/media/Proposal.jpg",
    width: 1333,
    height: 2000,
    alt: "Savea saying yes",
  },
  {
    src: "/media/EngagementRing.jpg",
    width: 1500,
    height: 2000,
    alt: "Savea's engagement ring",
  },
];

/** Our own photos, shown until the shared album has something in it. */
export const curatedPhotos: GalleryPhoto[] = ours.map((photo) => ({
  thumb: photo.src,
  kind: "photo",
  ...photo,
}));
