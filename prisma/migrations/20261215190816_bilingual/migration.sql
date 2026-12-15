-- AlterTable
ALTER TABLE "Banner" ADD COLUMN     "buttonTextEn" TEXT,
ADD COLUMN     "subtitleEn" TEXT,
ADD COLUMN     "titleEn" TEXT;

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "nameEn" TEXT;

-- AlterTable
ALTER TABLE "Page" ADD COLUMN     "contentEn" TEXT,
ADD COLUMN     "titleEn" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "descriptionEn" TEXT,
ADD COLUMN     "nameEn" TEXT,
ADD COLUMN     "shortDescriptionEn" TEXT,
ADD COLUMN     "unitEn" TEXT;

-- AlterTable
ALTER TABLE "ProductColor" ADD COLUMN     "nameEn" TEXT;
