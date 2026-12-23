DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'pesanan'
      AND column_name = 'stok_dipotong'
      AND data_type IN ('smallint', 'integer')
  ) THEN
    ALTER TABLE public.pesanan
      ALTER COLUMN stok_dipotong TYPE BOOLEAN
      USING stok_dipotong <> 0;
  END IF;
END $$;

ALTER TABLE public.pesanan
  ALTER COLUMN stok_dipotong SET DEFAULT FALSE,
  ALTER COLUMN stok_dipotong SET NOT NULL;
