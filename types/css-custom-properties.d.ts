import "react";

declare module "react" {
  interface CSSProperties {
    /** The position of an item in a staggered entrance animation. */
    "--stagger-index"?: number;
  }
}
