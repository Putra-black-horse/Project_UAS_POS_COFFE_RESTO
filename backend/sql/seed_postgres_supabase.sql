INSERT INTO kasir (id_kasir, nama, username, password, status, peran) VALUES
  (1, 'Raka Pratama', 'kasir1', '$2b$12$p4616XfTbz4gnt.AYRvWReoRUEiomtr2PTq2LxWj/fJ/H9gvUiFvS', 'aktif', 'kasir'),
  (2, 'Siti Rahmawati', 'admin', '$2b$12$OIioc.G/aldvG.jqCXislevnrmsBqezck2QotFJay52vs01iT0jsq', 'aktif', 'admin')
ON CONFLICT (id_kasir) DO UPDATE SET
  nama = EXCLUDED.nama,
  username = EXCLUDED.username,
  password = EXCLUDED.password,
  status = EXCLUDED.status,
  peran = EXCLUDED.peran;

INSERT INTO meja (id_meja, nomor_meja, kapasitas, status) VALUES
  (1, 'M01', 2, 'kosong'), (2, 'M02', 2, 'kosong'),
  (3, 'M03', 4, 'terisi'), (4, 'M04', 4, 'kosong'),
  (5, 'M05', 4, 'reservasi'), (6, 'M06', 6, 'kosong'),
  (7, 'M07', 2, 'kosong'), (8, 'M08', 8, 'kosong')
ON CONFLICT (id_meja) DO NOTHING;

INSERT INTO kategori_menu (id_kategori, nama_kategori, deskripsi) VALUES
  (1, 'Espresso Based', 'Racikan kopi berbasis espresso dari biji Arabica pilihan.'),
  (2, 'Non-Coffee', 'Teh seduh, cokelat, dan minuman segar tanpa kopi.'),
  (3, 'Main Course', 'Hidangan utama hangat dari dapur kafe.'),
  (4, 'Pastry', 'Roti lapis dan kue panggang pendamping minum kopi.')
ON CONFLICT (id_kategori) DO NOTHING;

INSERT INTO stok_bahan (id_bahan, nama_bahan, satuan, jumlah_stok, stok_minimum, harga_beli) VALUES
  (1, 'Biji Kopi Arabica', 'gram', 2400, 500, 280),
  (2, 'Susu Segar UHT', 'ml', 4800, 1000, 22),
  (3, 'Gula Aren Cair', 'ml', 1100, 300, 35),
  (4, 'Bubuk Matcha Uji', 'gram', 180, 200, 850),
  (5, 'Daun Teh Hitam', 'gram', 950, 200, 190),
  (6, 'Lemon Segar', 'pcs', 24, 8, 2500),
  (7, 'Sirloin Sapi', 'gram', 2200, 600, 240),
  (8, 'Kentang & Sayur Panggang', 'gram', 3000, 800, 40),
  (9, 'Adonan Croissant Butter', 'pcs', 18, 6, 8500),
  (10, 'Keju Cream & Cokelat', 'gram', 420, 450, 140)
ON CONFLICT (id_bahan) DO NOTHING;

INSERT INTO menu (id_menu, id_kategori, nama_menu, harga, deskripsi, status) VALUES
  (1, 1, 'Caffe Latte', 28000, 'Double espresso dengan steamed susu segar berbusa halus.', 'tersedia'),
  (2, 1, 'Kopi Susu Gula Aren', 26000, 'Espresso house blend, susu segar, dan gula aren organik.', 'tersedia'),
  (3, 1, 'Americano Panas / Es', 22000, 'Ekstraksi espresso murni dengan air mineral sejuk atau panas.', 'tersedia'),
  (4, 2, 'Iced Lemon Tea', 20000, 'Seduhan teh hitam dingin dengan perasan lemon segar.', 'tersedia'),
  (5, 2, 'Matcha Latte', 30000, 'Bubuk matcha Jepang dikocok bersama susu segar dingin.', 'tersedia'),
  (6, 2, 'Classic Dark Chocolate', 27000, 'Minuman cokelat pekat dengan campuran susu hangat.', 'tersedia'),
  (7, 3, 'Sirloin Steak Sketsa', 88000, 'Daging sirloin panggang dengan kentang panggang dan mentega herbal.', 'tersedia'),
  (8, 3, 'Beef Steak Rice Bowl', 52000, 'Potongan daging sapi panggang saus lada hitam dan sayuran.', 'tersedia'),
  (9, 3, 'Crispy Wedges Platter', 32000, 'Kentang panggang berbumbu rosemary dengan saus keju.', 'tersedia'),
  (10, 4, 'Butter Croissant', 24000, 'Croissant lapis renyah dipanggang hangat setiap pagi.', 'tersedia'),
  (11, 4, 'Pain au Chocolat', 27000, 'Pastry renyah dengan isian cokelat batang panggang.', 'tersedia'),
  (12, 4, 'Croissant Almond', 29000, 'Croissant panggang dengan krim almon manis dan irisan almon.', 'habis')
ON CONFLICT (id_menu) DO NOTHING;

INSERT INTO resep (id_resep, id_menu, id_bahan, takaran) VALUES
  (1,1,1,18),(2,1,2,150),(3,2,1,18),(4,2,2,140),(5,2,3,25),
  (6,3,1,18),(7,4,5,8),(8,4,6,0.5),(9,5,4,12),(10,5,2,160),
  (11,6,10,30),(12,6,2,160),(13,7,7,200),(14,7,8,150),(15,8,7,120),
  (16,8,8,100),(17,9,8,220),(18,9,10,25),(19,10,9,1),(20,11,9,1),
  (21,11,10,25),(22,12,9,1),(23,12,10,20)
ON CONFLICT (id_resep) DO NOTHING;

INSERT INTO pelanggan (id_pelanggan, nama, no_telepon, email, alamat) VALUES
  (1, 'Nadia Kusuma', '0812-3401-8890', 'nadia.kusuma@mail.id', 'Jl. Melati No. 14, Bandung'),
  (2, 'Bagas Wijaya', '0856-7712-3341', 'bagas.w@mail.id', 'Komplek Bumi Asri Blok C2'),
  (3, 'Clara Tanoto', '0813-9902-1145', 'clara.tan@mail.id', 'Jl. Cempaka Putih No. 8')
ON CONFLICT (id_pelanggan) DO NOTHING;

SELECT setval(pg_get_serial_sequence('kasir', 'id_kasir'), GREATEST((SELECT COALESCE(MAX(id_kasir), 0) FROM kasir), 1), true);
SELECT setval(pg_get_serial_sequence('meja', 'id_meja'), GREATEST((SELECT COALESCE(MAX(id_meja), 0) FROM meja), 1), true);
SELECT setval(pg_get_serial_sequence('kategori_menu', 'id_kategori'), GREATEST((SELECT COALESCE(MAX(id_kategori), 0) FROM kategori_menu), 1), true);
SELECT setval(pg_get_serial_sequence('stok_bahan', 'id_bahan'), GREATEST((SELECT COALESCE(MAX(id_bahan), 0) FROM stok_bahan), 1), true);
SELECT setval(pg_get_serial_sequence('menu', 'id_menu'), GREATEST((SELECT COALESCE(MAX(id_menu), 0) FROM menu), 1), true);
SELECT setval(pg_get_serial_sequence('resep', 'id_resep'), GREATEST((SELECT COALESCE(MAX(id_resep), 0) FROM resep), 1), true);
SELECT setval(pg_get_serial_sequence('pelanggan', 'id_pelanggan'), GREATEST((SELECT COALESCE(MAX(id_pelanggan), 0) FROM pelanggan), 1), true);
