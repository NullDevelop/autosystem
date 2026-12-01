-- AlterTable
ALTER TABLE "budget" ADD COLUMN     "signedIp" TEXT,
ADD COLUMN     "signedUserAgent" TEXT;

-- AlterTable
ALTER TABLE "service_order" ADD COLUMN     "signedIp" TEXT,
ADD COLUMN     "signedUserAgent" TEXT;
