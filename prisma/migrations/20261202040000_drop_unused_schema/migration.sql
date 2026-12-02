-- Drop unused columns from PillarCard
ALTER TABLE "PillarCard" DROP COLUMN IF EXISTS "detailBlocks";
ALTER TABLE "PillarCard" DROP COLUMN IF EXISTS "mapMarkersExcel";

-- Drop unused tables
DROP TABLE IF EXISTS "PillarAgregat";
DROP TABLE IF EXISTS "MapIndicator";
