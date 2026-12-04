import type { GalleryPhoto } from "./types";

const ours: Omit<GalleryPhoto, "kind">[] = [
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
    width: 3840,
    height: 2880,
    alt: "Aaron and Savea at Christmas",
  },
  {
    src: "/media/ChristmasSilly.jpg",
    width: 3840,
    height: 2160,
    alt: "Aaron and Savea being silly at Christmas",
  },
  {
    src: "/media/HuggingInForest.jpg",
    width: 3600,
    height: 2400,
    alt: "Aaron and Savea hugging in a forest",
  },
  {
    src: "/media/FamilyTogether.jpg",
    width: 2880,
    height: 3840,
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
    width: 2400,
    height: 3600,
    alt: "Savea saying yes",
  },
  {
    src: "/media/EngagementRing.jpg",
    width: 4000,
    height: 3000,
    alt: "Savea's engagement ring",
  },
];

/** Our own photos, shown until the shared album has something in it. */
export const curatedPhotos: GalleryPhoto[] = ours.map((photo) => ({
  kind: "photo",
  ...photo,
}));
