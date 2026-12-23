"""Pengujian end-to-end REST API Flask + MySQL Laragon (pos_kafe) dan Midtrans Sandbox."""
import sys
from app import create_app


def run_tests() -> None:
    app = create_app(init_db=True)
    client = app.test_client()

    # 1. Health & Payment Config
    res = client.get('/api/health')
    assert res.status_code == 200 and res.get_json()['status'] == 'ok', res.get_json()

    res = client.get('/api/payments/config')
    assert res.status_code == 200 and res.get_json()['mode'] in ('sandbox_demo', 'midtrans_sandbox')

    # 2. Security QA: Reset throttle -> 3x fail -> 400 CAPTCHA required -> 5x fail -> 429 lockout
    client.post('/api/auth/reset-throttle', json={'username': 'kasir1'})
    for i in range(1, 4):
        r = client.post('/api/auth/login', json={'username': 'kasir1', 'password': 'salah'})
        assert r.status_code == 401, (i, r.status_code, r.get_json())
    assert r.get_json()['require_captcha'] is True

    # Bypass CAPTCHA ditolak 400
    r = client.post('/api/auth/login', json={'username': 'kasir1', 'password': 'demo123'})
    assert r.status_code == 400, r.get_json()

    # Selesaikan CAPTCHA dengan jawaban salah -> gagal ke-4 -> gagal ke-5 -> 429 Lockout
    cap = client.get('/api/auth/captcha').get_json()
    ans = str(cap['a'] + cap['b'])
    r4 = client.post(
        '/api/auth/login',
        json={
            'username': 'kasir1',
            'password': 'salah',
            'captcha_token': cap['challenge_token'],
            'captcha_answer': ans,
        },
    )
    assert r4.status_code == 401, r4.get_json()

    r5 = client.post(
        '/api/auth/login',
        json={
            'username': 'kasir1',
            'password': 'salah',
            'captcha_token': cap['challenge_token'],
            'captcha_answer': ans,
        },
    )
    assert r5.status_code == 429, r5.get_json()

    # Reset throttle lalu login berhasil
    client.post('/api/auth/reset-throttle', json={'username': 'kasir1'})
    login_res = client.post('/api/auth/login', json={'username': 'kasir1', 'password': 'demo123'})
    assert login_res.status_code == 200, login_res.get_json()
    token = login_res.get_json()['access_token']
    headers = {'Authorization': f'Bearer {token}'}
    cashier_user_id = client.get('/api/auth/me', headers=headers).get_json()['user']['id_kasir']
    cashier_snapshot = client.get('/api/bootstrap', headers=headers).get_json()
    assert [user['id_kasir'] for user in cashier_snapshot['kasir']] == [cashier_user_id]
    assert cashier_snapshot['audit_logs'] == []
    assert client.get('/api/kasir', headers=headers).status_code == 403
    assert client.get('/api/auth/audit-logs', headers=headers).status_code == 403
    assert client.post(
        '/api/kasir',
        json={'nama': 'Tidak Diizinkan', 'username': 'no_access', 'password': 'pass123'},
        headers=headers,
    ).status_code == 403

    admin_client = app.test_client()
    admin_login = admin_client.post('/api/auth/login', json={'username': 'admin', 'password': 'admin123'})
    assert admin_login.status_code == 200, admin_login.get_json()
    admin_headers = {'Authorization': f"Bearer {admin_login.get_json()['access_token']}"}
    admin_snapshot = admin_client.get('/api/bootstrap', headers=admin_headers).get_json()
    admin_user_id = next(user['id_kasir'] for user in admin_snapshot['kasir'] if user['username'] == 'admin')
    assert len(admin_snapshot['kasir']) > 1
    assert admin_client.get('/api/kasir', headers=admin_headers).status_code == 200
    assert client.put(
        f'/api/kasir/{admin_user_id}',
        json={'nama': 'Diubah Kasir', 'peran': 'admin'},
        headers=headers,
    ).status_code == 403
    assert client.patch(
        f'/api/kasir/{admin_user_id}/status',
        headers=headers,
    ).status_code == 403
    assert client.delete(f'/api/kasir/{admin_user_id}', headers=headers).status_code == 403
    assert client.patch(
        f'/api/kasir/{admin_user_id}/password',
        json={'password': 'password-baru'},
        headers=headers,
    ).status_code == 403
    assert client.patch(
        f'/api/kasir/{cashier_user_id}/password',
        json={'password': 'demo123'},
        headers=headers,
    ).status_code == 200

    # 3. CRUD Meja
    m_create = client.post('/api/meja', json={'nomor_meja': 'M99', 'kapasitas': 6}, headers=headers)
    assert m_create.status_code == 201, m_create.get_json()
    meja_id = m_create.get_json()['id_meja']
    assert client.put(f'/api/meja/{meja_id}', json={'nomor_meja': 'M98', 'kapasitas': 8, 'status': 'reservasi'}, headers=headers).status_code == 200
    assert client.patch(f'/api/meja/{meja_id}/status', json={'status': 'kosong'}, headers=headers).status_code == 200
    assert client.delete(f'/api/meja/{meja_id}', headers=headers).status_code == 200

    # 4. CRUD Kategori + Menu + Resep + Stok Bahan
    k_create = client.post('/api/kategori-menu', json={'nama_kategori': 'Mocktail Test', 'deskripsi': 'Segar'}, headers=headers)
    assert k_create.status_code == 201
    kat_id = k_create.get_json()['id_kategori']
    assert client.put(f'/api/kategori-menu/{kat_id}', json={'nama_kategori': 'Mocktail Uji', 'deskripsi': 'Baru'}, headers=headers).status_code == 200

    b_create = client.post(
        '/api/stok-bahan',
        json={'nama_bahan': 'Sirup Uji', 'satuan': 'ml', 'jumlah_stok': 500, 'stok_minimum': 100, 'harga_beli': 50},
        headers=headers,
    )
    assert b_create.status_code == 201
    bahan_id = b_create.get_json()['id_bahan']
    assert client.put(
        f'/api/stok-bahan/{bahan_id}',
        json={'nama_bahan': 'Sirup Uji Edit', 'satuan': 'ml', 'jumlah_stok': 500, 'stok_minimum': 120, 'harga_beli': 60},
        headers=headers,
    ).status_code == 200
    restock_res = client.post(f'/api/stok-bahan/{bahan_id}/restock', json={'qty_added': 250}, headers=headers)
    assert restock_res.status_code == 200 and restock_res.get_json()['jumlah_stok'] == 750

    menu_create = client.post(
        '/api/menu',
        json={'id_kategori': kat_id, 'nama_menu': 'Mojito Uji', 'harga': 25000, 'deskripsi': 'Segar', 'status': 'tersedia'},
        headers=headers,
    )
    assert menu_create.status_code == 201
    menu_id = menu_create.get_json()['id_menu']
    assert client.put(
        f'/api/menu/{menu_id}',
        json={'id_kategori': kat_id, 'nama_menu': 'Mojito Uji Edit', 'harga': 27000, 'deskripsi': 'Mint', 'status': 'tersedia'},
        headers=headers,
    ).status_code == 200
    assert client.put(f'/api/menu/{menu_id}/resep', json={'entries': [{'id_bahan': bahan_id, 'takaran': 30}]}, headers=headers).status_code == 200
    assert client.patch(f'/api/menu/{menu_id}/status', json={}, headers=headers).status_code == 200

    # Hapus menu, bahan, kategori uji
    assert client.delete(f'/api/menu/{menu_id}', headers=headers).status_code == 200
    assert client.delete(f'/api/stok-bahan/{bahan_id}', headers=headers).status_code == 200
    assert client.delete(f'/api/kategori-menu/{kat_id}', headers=headers).status_code == 200

    # 5. CRUD Pelanggan
    p_create = client.post('/api/pelanggan', json={'nama': 'Pelanggan Uji', 'no_telepon': '08111'}, headers=headers)
    assert p_create.status_code == 201
    pel_id = p_create.get_json()['id_pelanggan']
    assert client.put(f'/api/pelanggan/{pel_id}', json={'nama': 'Pelanggan Edit', 'no_telepon': '08222'}, headers=headers).status_code == 200
    assert client.delete(f'/api/pelanggan/{pel_id}', headers=headers).status_code == 200

    # 6. CRUD Kasir
    u_create = admin_client.post('/api/kasir', json={'nama': 'Kasir Uji', 'username': 'kasir_uji', 'password': 'pass123', 'peran': 'kasir'}, headers=admin_headers)
    assert u_create.status_code == 201
    kasir_id = u_create.get_json()['id_kasir']
    assert admin_client.put(f'/api/kasir/{kasir_id}', json={'nama': 'Kasir Uji Edit', 'peran': 'admin'}, headers=admin_headers).status_code == 200
    assert admin_client.patch(f'/api/kasir/{kasir_id}/status', headers=admin_headers).status_code == 200
    assert admin_client.patch(f'/api/kasir/{kasir_id}/password', json={'password': 'newpass123'}, headers=admin_headers).status_code == 200
    assert admin_client.delete(f'/api/kasir/{kasir_id}', headers=admin_headers).status_code == 200

    # 7. Transaksi Tunai + Pemotongan Stok + Batal (Restorasi Stok) + Hapus
    cash_res = client.post(
        '/api/pesanan/cash',
        json={
            'tipe': 'dine_in',
            'id_meja': 2,
            'id_pelanggan': 1,
            'catatan': 'Uji transaksi tunai',
            'jumlah_bayar': 50000,
            'items': [{'id_menu': 1, 'qty': 1, 'catatan': 'Less ice'}],
        },
        headers=headers,
    )
    assert cash_res.status_code == 201, cash_res.get_json()
    cash_data = cash_res.get_json()
    assert cash_data['pembayaran']['kembalian'] == 22000
    assert len(cash_data['deducted_stocks']) == 2
    cash_order_id = cash_data['pesanan']['id_pesanan']

    # Batalkan pesanan -> stok pulih & meja kembali kosong
    assert client.patch(f'/api/pesanan/{cash_order_id}/status', json={'status': 'batal'}, headers=headers).status_code == 200
    assert client.delete(f'/api/pesanan/{cash_order_id}', headers=headers).status_code == 200

    # 8. Pembayaran non-tunai dicatat lunas langsung tanpa payment gateway
    noncash_res = client.post(
        '/api/pesanan/cash',
        json={
            'tipe': 'takeaway',
            'catatan': 'Uji pembayaran QRIS CRUD',
            'metode': 'qris',
            'jumlah_bayar': 0,
            'items': [{'id_menu': 2, 'qty': 1, 'catatan': ''}],
        },
        headers=headers,
    )
    assert noncash_res.status_code == 201, noncash_res.get_json()
    noncash_data = noncash_res.get_json()
    assert noncash_data['pembayaran']['metode'] == 'qris'
    assert noncash_data['pembayaran']['status'] == 'lunas'
    assert noncash_data['pembayaran']['jumlah_bayar'] == noncash_data['pesanan']['total']
    assert noncash_data['pembayaran']['kembalian'] == 0
    noncash_order_id = noncash_data['pesanan']['id_pesanan']
    assert client.patch(
        f'/api/pesanan/{noncash_order_id}/status',
        json={'status': 'batal'},
        headers=headers,
    ).status_code == 200
    assert client.delete(f'/api/pesanan/{noncash_order_id}', headers=headers).status_code == 200

    # 9. Legacy Payment Gateway API compatibility
    mdt_ok = client.post(
        '/api/payments/midtrans/create',
        json={
            'tipe': 'takeaway',
            'id_meja': None,
            'id_pelanggan': None,
            'catatan': 'Uji QRIS Sandbox',
            'metode': 'qris',
            'items': [{'id_menu': 2, 'qty': 2, 'catatan': ''}],
        },
        headers=headers,
    )
    assert mdt_ok.status_code == 201, mdt_ok.get_json()
    pay_id = mdt_ok.get_json()['pembayaran']['id_pembayaran']
    assert mdt_ok.get_json()['pembayaran']['status'] == 'pending'

    sim_ok = client.post(
        '/api/payments/midtrans/simulate',
        json={'id_pembayaran': pay_id, 'outcome': 'settlement'},
        headers=headers,
    )
    assert sim_ok.status_code == 200, sim_ok.get_json()
    assert sim_ok.get_json()['pembayaran']['status'] == 'lunas'
    assert len(sim_ok.get_json()['deducted_stocks']) > 0

    # Test expire path
    mdt_exp = client.post(
        '/api/payments/midtrans/create',
        json={
            'tipe': 'takeaway',
            'metode': 'ewallet',
            'items': [{'id_menu': 1, 'qty': 1, 'catatan': ''}],
        },
        headers=headers,
    )
    assert mdt_exp.status_code == 201
    exp_pay_id = mdt_exp.get_json()['pembayaran']['id_pembayaran']
    sim_exp = client.post(
        '/api/payments/midtrans/simulate',
        json={'id_pembayaran': exp_pay_id, 'outcome': 'expire'},
        headers=headers,
    )
    assert sim_exp.status_code == 200
    assert sim_exp.get_json()['pembayaran']['status'] == 'gagal'
    assert sim_exp.get_json()['pesanan']['status'] == 'batal'

    # 9. Laporan Summary & Reset Demo Data bersih kembali
    rep = client.get('/api/reports/summary', headers=headers)
    assert rep.status_code == 200 and rep.get_json()['total_revenue'] > 0

    reset = client.post('/api/demo/reset', headers=headers)
    assert reset.status_code == 200

    print('ALL E2E CRUD + SECURITY + PAYMENT TESTS PASSED!')


if __name__ == '__main__':
    try:
        run_tests()
    except AssertionError as exc:
        print('TEST FAILED:', repr(exc))
        sys.exit(1)
