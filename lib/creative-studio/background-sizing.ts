export function shouldOfferBackgroundResize(background:boolean, current:{width:number;height:number}, image:{width:number;height:number}, maxPixels:number):boolean {
 return background && Number.isSafeInteger(image.width) && Number.isSafeInteger(image.height)
  && image.width>0 && image.height>0 && image.width<=8192 && image.height<=8192
  && image.width*image.height<=maxPixels
  && (current.width!==image.width || current.height!==image.height);
}
