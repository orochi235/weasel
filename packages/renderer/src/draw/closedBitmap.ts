/** A closed bitmap reads as 0×0, and uploading one throws: the image cache
 *  closes what it drops, and a command kept past that draws nothing. */
export const closed = (image: ImageBitmap): boolean => image.width === 0 || image.height === 0;
