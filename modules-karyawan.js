'use strict';
// ============================================================
// MODULES.JS — HRD & Legal IJEF Corp v15.0
// ============================================================

// == DASHBOARD ================================================-
async function renderDashboard() {
  const main = document.getElementById('mainContent');
  if (!main) return;

  main.innerHTML =
    `<div class="page-title"><span>${renderBackButton()}🏠 Beranda</span></div>
    <div class="stats-grid" id="dashStats">Loading...</div>
    <div class="grid-2" id="dashWidgets"></div>`;

  const [karyawan, cuti, pengumuman, overtime, reimburse, dinas] = await Promise.all([
    db.collection('hrd_karyawan').where('status', '==', 'aktif').get(),
    db.collection('hrd_cuti').where('status', '==', 'pending').get(),
    db.collection('hrd_pengumuman').get(),
    db.collection('hrd_overtime').where('status', '==', 'pending').get(),
    db.collection('hrd_reimbursement').where('status', '==', 'pending').get(),
    db.collection('hrd_dinas_luar').where('status', '==', 'pending').get(),
  ]);

  const isBOD = currentUser.role === 'bod';
  let gradeMapDash = {};
  if (isBOD) {
    karyawan.forEach((d) => {
      const k = d.data();
      gradeMapDash[(k.nama || '').toLowerCase()] = (k.gradeJabatan || k.posisi || '').toLowerCase();
    });
  }
  function isHeadLevel(nama) {
    if (!isBOD) return true;
    const grade = gradeMapDash[(nama || '').toLowerCase()] || '';
    return grade.includes('head');
  }

  let cutiCount = 0, overtimeCount = 0, reimburseCount = 0, dinasCount = 0;
  if (isBOD) {
    cuti.forEach((d) => { if (isHeadLevel(d.data().nama)) cutiCount++; });
    overtime.forEach((d) => { if (isHeadLevel(d.data().nama)) overtimeCount++; });
    reimburse.forEach((d) => { if (isHeadLevel(d.data().nama)) reimburseCount++; });
    dinas.forEach((d) => { if (isHeadLevel(d.data().nama)) dinasCount++; });
  } else {
    cutiCount = cuti.size;
    overtimeCount = overtime.size;
    reimburseCount = reimburse.size;
    dinasCount = dinas.size;
  }

  const totalPending = cutiCount + overtimeCount + reimburseCount + dinasCount;
  const statsEl = document.getElementById('dashStats');
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stat-card" style="cursor:pointer" onclick="navigateTo('karyawan')"><div class="stat-icon">👥</div><div class="stat-value">${karyawan.size}</div><div class="stat-label">Total Karyawan</div></div>
      <div class="stat-card" style="cursor:pointer" onclick="navigateTo('approval-center')"><div class="stat-icon">📋</div><div class="stat-value">${totalPending}</div><div class="stat-label">Pengajuan Pending</div></div>
      <div class="stat-card" style="cursor:pointer" onclick="navigateTo('pengumuman')"><div class="stat-icon">📢</div><div class="stat-value">${pengumuman.size}</div><div class="stat-label">Pengumuman</div></div>`;
  }

  // --- WIDGETS ---
  let widgetLeft = '';

  // 1. Pengajuan Pending
  widgetLeft += '<div class="card"><div class="card-title mb-8">📋 Pengajuan Menunggu Approval</div>';
  if (!totalPending) {
    widgetLeft += '<p class="text-sm" style="color:#999">Tidak ada pengajuan pending</p>';
  } else {
    widgetLeft += `<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px">`;
    if (cutiCount) widgetLeft += `<div style="cursor:pointer;padding:8px 12px;background:#fff3e0;border-radius:8px;font-size:.82rem" onclick="navigateTo('cuti')"><span class="fw-700">${cutiCount}</span> Cuti/Izin</div>`;
    if (overtimeCount) widgetLeft += `<div style="cursor:pointer;padding:8px 12px;background:#e3f2fd;border-radius:8px;font-size:.82rem" onclick="navigateTo('overtime')"><span class="fw-700">${overtimeCount}</span> Overtime</div>`;
    if (reimburseCount) widgetLeft += `<div style="cursor:pointer;padding:8px 12px;background:#e8f5e9;border-radius:8px;font-size:.82rem" onclick="navigateTo('reimbursement')"><span class="fw-700">${reimburseCount}</span> Reimburse</div>`;
    if (dinasCount) widgetLeft += `<div style="cursor:pointer;padding:8px 12px;background:#fce4ec;border-radius:8px;font-size:.82rem" onclick="navigateTo('absensi')"><span class="fw-700">${dinasCount}</span> Dinas Luar</div>`;
    widgetLeft += `</div>`;
  }
  widgetLeft += '</div>';

  // Aksi Cepat
  widgetLeft += `<div class="card"><div class="card-title mb-12">⚡ Aksi Cepat</div><div style="display:flex;gap:8px;flex-wrap:wrap">`;
  const actions = [
    { label: 'Daily Task', page: 'daily-task', icon: '📝', color: '#1565c0' },
    { label: 'Absensi', page: 'absensi', icon: '📍', color: '#000' },
    { label: 'Cuti', page: 'cuti', icon: '🏖️', color: '#546e7a' },
    { label: 'Overtime', page: 'overtime', icon: '⏰', color: '#f57f17' },
    { label: 'Karyawan', page: 'karyawan', icon: '👥', color: '#2e7d32' },
    { label: 'Approval', page: 'approval-center', icon: '✅', color: '#7cb342' },
    { label: 'FORM KAIZEN', page: 'kaizen', icon: '⚡', color: '#ef6c00' },
    { label: 'Penggajian', page: 'penggajian', icon: '💰', color: '#6a1b9a' },
    { label: 'Reimburse', page: 'reimbursement', icon: '🧾', color: '#00838f' },
    { label: 'Meeting', page: 'meeting', icon: '📅', color: '#0277bd' },
    { label: 'Obrolan', page: 'chat', icon: '💬', color: '#4e342e' },
    { label: 'Broadcast', page: 'broadcast', icon: '📡', color: '#37474f' },
  ];
  actions.forEach((a) => {
    widgetLeft += `<button class="btn btn-xs" style="background:${a.color};color:#fff" onclick="navigateTo('${a.page}')">${a.icon} ${a.label}</button>`;
  });
  widgetLeft += `</div></div>`;

  // Pengumuman
  widgetLeft += '<div class="card"><div class="card-title mb-8">📢 Pengumuman Terbaru</div>';
  if (pengumuman.empty) {
    widgetLeft += '<p class="text-sm" style="color:#999">Belum ada</p>';
  } else {
    const items = [];
    pengumuman.forEach((d) => items.push({ id: d.id, ...d.data() }));
    items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    items.slice(0, 5).forEach((p) => {
      widgetLeft += `<div style="padding:8px 0;border-bottom:1px solid var(--border);cursor:pointer" onclick="viewPengumuman('${p.id}')"><div class="fw-700 text-sm">${escHtml(p.judul)}</div><div class="text-xs" style="color:#999">${formatDate(p.createdAt)}</div></div>`;
    });
  }
  widgetLeft += '</div>';

  // 4. Birthday Reminder (Moved here)
  widgetLeft += '<div id="portalBirthdaySection"></div>';

  // --- RIGHT WIDGETS ---
  let widgetRight = '';

  // User Info Card (Profil Administrator)
  const u = currentUser;
  widgetRight += `
  <div class="card" style="border-left:4px solid var(--primary)">
    <div class="flex gap-16" style="align-items:center">
      <div style="width:50px;height:50px;font-size:1.5rem;background:var(--primary);color:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center">${u.nama.charAt(0)}</div>
      <div>
        <div class="fw-700" style="font-size:1rem">${escHtml(u.nama)}</div>
        <div class="text-sm" style="color:#999">${escHtml(u.id)} • ${escHtml(u.departemen || '-')}</div>
      </div>
    </div>
  </div>`;

  // Financial Portal Link
  const _lkDashUsers = ['muhammad agus ryanda', 'siti sofuroh', 'irsan janwar wibawa', 'misriana'];
  if (_lkDashUsers.includes((currentUser.nama || "").toLowerCase())) {
    widgetRight += `<div class="card" style="border-left:4px solid #2e7d32">
      <div class="card-title mb-8">💰 Portal Keuangan</div>
      <p class="text-xs color-gray mb-12">Akses cepat ke Sistem Laporan Keuangan IJEF Corp.</p>
      <a href="https://laporankeuanganijef.netlify.app/" target="_blank" class="btn btn-sm" style="background:#2e7d32;color:#fff;width:100%;text-align:center;display:block">📊 Buka Laporan Keuangan</a>
    </div>`;
  }

  // Team Report Widget (HEAD+)
  if (hasHeadLevelAccess()) {
    widgetRight += `
    <div class="card" id="dashTeamReportSection">
      <div class="card-title mb-12" style="display:flex;justify-content:space-between;align-items:center">
        <span>📊 Report Tim Hari Ini</span>
        <div style="display:flex;gap:6px">
          <button class="btn btn-xs btn-outline" onclick="loadPortalTeamReport('dashTeamReportList', '_dashTeamDivFilter')">🔄</button>
          <button class="btn btn-xs btn-primary" onclick="navigateTo('daily-task')">Lihat Semua</button>
        </div>
      </div>
      <div id="dashTeamReportList"><p class="text-sm" style="color:#999">Memuat...</p></div>
    </div>`;
  }

  if (isBOD) {
    widgetRight += '<div class="card" style="border-left:4px solid #0d47a1"><div class="card-title mb-12" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><span>📋 Tugaskan Daily Task</span><div style="display:flex;gap:6px"><button class="btn btn-xs btn-primary" onclick="modalAddTask()">+ Tugaskan Task</button><button class="btn btn-xs btn-outline" onclick="navigateTo(\'daily-task\')">Lihat Semua</button></div></div><div id="dashBodTaskList"><p class="text-sm" style="color:#999">Memuat...</p></div></div>';
  }

  const widgetsEl = document.getElementById('dashWidgets');
  if (widgetsEl) {
    widgetsEl.innerHTML = `<div>${widgetLeft}</div><div>${widgetRight}</div>`;
  }

  if (hasHeadLevelAccess()) {
      if (typeof loadPortalTeamReport === 'function') {
          loadPortalTeamReport('dashTeamReportList', '_dashTeamDivFilter').catch(() => {});
      }
  }

  if (isBOD) {
    loadDashBodTasks();
  }

  // Load birthday reminders for Admin/BOD/Head
  if (typeof loadBirthdayReminders === 'function') {
      loadBirthdayReminders().catch(() => {});
  }
}

async function loadDashBodTasks() {
  const el = document.getElementById('dashBodTaskList');
  if (!el) return;
  try {
    const snap = await db.collection('hrd_daily_tasks').where('ownerLevel', '==', 2).get();
    let docs = [];
    snap.forEach((d) => docs.push({ id: d.id, ...d.data() }));
    docs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    docs = docs.slice(0, 5);
    let h = '';
    if (docs.length === 0) h = '<p class="text-sm" style="color:#999">Tidak ada tugas aktif</p>';
    else {
      docs.forEach((p) => {
        const badge = p.done ? 'badge-success' : 'badge-warning';
        h += `<div style="padding:10px 0;border-bottom:1px solid #eee"><div class="flex justify-between"><b>${escHtml(p.targetUserName || '-')}</b> <span class="badge ${badge}">${p.done ? 'Selesai' : 'Proses'}</span></div><div class="text-sm">${escHtml(p.title)}</div><div class="text-xs color-gray">${formatDate(p.tanggal)}</div></div>`;
      });
    }
    el.innerHTML = h;
  } catch (e) {
    el.innerHTML = '<p class="text-xs color-danger">Gagal memuat tugas</p>';
  }
}

function modalKaryawan(id) {
  if (id)
    db.collection('hrd_karyawan')
      .doc(id)
      .get()
      .then((d) => showKaryawanForm(id, d.data() || {}));
  else showKaryawanForm(null, {});
}

async function showKaryawanForm(id, p) {
  window._kyFoto = p.foto || null;
  // Initialize document variables
  window._kyKtpFile = p.ktpFile || null;
  window._kyKkFile = p.kkFile || null;
  window._kyNpwpFile = p.npwpFile || null;
  window._kyBukuNikahFile = p.bukuNikahFile || null;
  window._kyCvFile = p.cvFile || null;
  window._kyOtherFiles = p.otherFiles || [];

  const [depts, posisi, cabang, karySnap] = await Promise.all([
    db.collection('hrd_departemen').get(),
    db.collection('hrd_posisi').get(),
    db.collection('hrd_cabang').get(),
    db.collection('hrd_karyawan').where('status', '==', 'aktif').get(),
  ]);

  let atasanOpts = '<option value="">-- Pilih Atasan Langsung --</option>';
  karySnap.forEach(d => {
    const k = d.data();
    if (k.nama && k.nama !== p.nama) {
      atasanOpts += `<option value="${escAttr(k.nama)}" ${p.atasan === k.nama ? 'selected' : ''}>${escHtml(k.nama)} — ${escHtml(k.posisi || k.departemen || '-')}</option>`;
    }
  });

  let dOpts = '<option value="">-- Pilih Departemen Utama --</option>';
  const allDeptNames = ['ACADEMIC', 'OFFICE'];
  depts.forEach((d) => {
      const name = d.data().nama;
      dOpts += `<option value="${name}" ${p.departemen === name ? 'selected' : ''}>${name}</option>`;
      if (name && !allDeptNames.map(x => x.toUpperCase()).includes(name.toUpperCase())) {
          allDeptNames.push(name);
      }
  });

  const currentTambahan = Array.isArray(p.departemenTambahan)
      ? p.departemenTambahan.map(x => String(x).toUpperCase().trim())
      : (p.departemenTambahan ? [String(p.departemenTambahan).toUpperCase().trim()] : []);

  // For Irsan Janwar Wibawa, always include BOTH ACADEMIC and OFFICE responsibilities
  if ((p.nama || '').toLowerCase().includes('irsan janwar')) {
      if (!currentTambahan.includes('ACADEMIC')) currentTambahan.push('ACADEMIC');
      if (!currentTambahan.includes('OFFICE')) currentTambahan.push('OFFICE');
  }

  let deptCheckboxes = '';
  allDeptNames.forEach(deptName => {
      const isChecked = currentTambahan.includes(deptName.toUpperCase().trim());
      deptCheckboxes += `
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:.85rem;cursor:pointer;background:#fff;padding:6px 12px;border-radius:6px;border:1px solid #d0d9ff">
              <input type="checkbox" name="kyDeptTambahan" value="${escAttr(deptName)}" ${isChecked ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--primary)">
              <b>${escHtml(deptName)}</b>
          </label>
      `;
  });

  let pOpts = '<option value="">-- Pilih Posisi --</option>';
  let hasGA = false;
  posisi.forEach((d) => {
      const name = d.data().nama;
      if (name.toUpperCase() === 'GENERAL AFFAIR') hasGA = true;
      pOpts += `<option value="${name}" ${p.posisi === name ? 'selected' : ''}>${name}</option>`;
  });
  if (!hasGA) {
      pOpts += `<option value="GENERAL AFFAIR" ${p.posisi === 'GENERAL AFFAIR' ? 'selected' : ''}>GENERAL AFFAIR</option>`;
  }

  let cOpts = '<option value="">-- Pilih Cabang --</option>';
  cabang.forEach((d) => {
      const name = d.data().nama;
      cOpts += `<option value="${name}" ${p.cabang === name ? 'selected' : ''}>${name}</option>`;
  });

  const renderFileBadge = (file, id) => {
      if (!file) return `<div id="${id}" class="text-xs color-gray">Belum ada file</div>`;
      return `<div id="${id}"><span class="badge badge-success">✓ ${escHtml(file.name || 'File terupload')}</span></div>`;
  };

  openModal(
    `<div class="modal-title">${id ? 'Edit' : 'Tambah'} Karyawan</div>
    <div style="max-height:80vh; overflow-y:auto; padding-right:10px">
        <div style="display:flex;gap:20px;margin-bottom:20px;background:#f9f9f9;padding:15px;border-radius:12px">
          <div id="kyFotoPreview" style="width:120px;height:120px;border-radius:12px;background:#eee;overflow:hidden;cursor:pointer;border:2px solid var(--primary)" onclick="document.getElementById('kyFotoFile').click()">${p.foto ? `<img src="${p.foto}" style="width:100%;height:100%;object-fit:cover">` : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:3rem">👤</div>'}</div>
          <div style="flex:1">
            <input type="file" id="kyFotoFile" accept="image/*" style="display:none" onchange="previewKaryawanFoto(this)">
            <div class="fw-700 mb-4">Pas Foto / Foto Profil</div>
            <button class="btn btn-sm btn-primary" onclick="document.getElementById('kyFotoFile').click()">📸 Upload Pas Foto</button>
            <p class="text-xs color-gray mt-8">Foto ini akan terintegrasi langsung dengan profil sistem.</p>
          </div>
        </div>

        <div class="fw-700 mb-8 color-primary" style="border-bottom:1px solid #eee; padding-bottom:4px">📋 Informasi Kepegawaian</div>
        <div class="grid-2">
          <div class="form-group"><label>NIP</label><input class="form-control" id="kyNip" value="${escHtml(p.nip || '')}" placeholder="NIP2024xxx"></div>
          <div class="form-group"><label>Nama Lengkap</label><input class="form-control" id="kyNama" value="${escHtml(p.nama || '')}"></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Departemen Utama</label><select class="form-control" id="kyDept">${dOpts}</select></div>
          <div class="form-group"><label>Posisi</label><select class="form-control" id="kyPos">${pOpts}</select></div>
        </div>
        <div class="form-group mb-12">
          <label class="fw-700 color-primary text-xs">🏢 Tanggung Jawab Divisi / Departemen Tambahan (Multi-Role)</label>
          <div style="background:#f8f9ff;padding:10px;border-radius:8px;border:1px solid #d0d9ff;display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">
            ${deptCheckboxes}
          </div>
          <p class="text-xs color-gray mt-4">Centang divisi tambahan (misal: <b>ACADEMIC</b>) untuk memberikan tanggung jawab, hak akses laporan, approval, dan cakupan isi divisi akademik pada karyawan ini.</p>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Atasan Langsung</label><select class="form-control" id="kyAtasan">${atasanOpts}</select></div>
          <div class="form-group"><label>Cabang</label><select class="form-control" id="kyCabang">${cOpts}</select></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Tipe Karyawan</label><select class="form-control" id="kyTipe"><option value="PKWTT" ${p.tipeKaryawan === 'PKWTT' ? 'selected' : ''}>PKWTT (Tetap)</option><option value="PKWT" ${p.tipeKaryawan === 'PKWT' ? 'selected' : ''}>PKWT (Kontrak)</option><option value="PROBATION" ${p.tipeKaryawan === 'PROBATION' ? 'selected' : ''}>PROBATION</option><option value="FREELANCE" ${p.tipeKaryawan === 'FREELANCE' ? 'selected' : ''}>FREELANCE</option></select></div>
          <div class="form-group"><label>Status Kerja</label><select class="form-control" id="kyStatus"><option value="aktif" ${p.status === 'aktif' ? 'selected' : ''}>Aktif</option><option value="nonaktif" ${p.status === 'nonaktif' ? 'selected' : ''}>Nonaktif</option></select></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Tanggal Masuk</label><input class="form-control" type="date" id="kyMasuk" value="${p.tanggalMasuk || ''}"></div>
          <div class="form-group"><label>Grade Jabatan</label><input class="form-control" id="kyGrade" value="${escHtml(p.gradeJabatan || '')}" placeholder="Staff, Leader, Manager, dll"></div>
        </div>
          <div class="form-group"><label>Grade Jabatan</label><input class="form-control" id="kyGrade" value="${escHtml(p.gradeJabatan || '')}" placeholder="Staff, Leader, Manager, dll"></div>
        </div>

        <div class="fw-700 mb-8 mt-16 color-primary" style="border-bottom:1px solid #eee; padding-bottom:4px">👤 Data Pribadi & Dokumen</div>
        <div class="grid-2">
          <div class="form-group"><label>NIK (KTP)</label><input class="form-control" id="kyNik" value="${escHtml(p.nik || '')}"></div>
          <div class="form-group"><label>NPWP</label><input class="form-control" id="kyNpwp" value="${escHtml(p.npwp || '')}"></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Tempat Lahir</label><input class="form-control" id="kyTempatLahir" value="${escHtml(p.tempatLahir || '')}"></div>
          <div class="form-group"><label>Tanggal Lahir</label><input class="form-control" type="date" id="kyLahir" value="${p.tanggalLahir || ''}"></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Jenis Kelamin</label><select class="form-control" id="kyGender"><option value="">-- Pilih --</option><option value="Laki-laki" ${p.gender === 'Laki-laki' ? 'selected' : ''}>Laki-laki</option><option value="Perempuan" ${p.gender === 'Perempuan' ? 'selected' : ''}>Perempuan</option></select></div>
          <div class="form-group"><label>Agama</label><input class="form-control" id="kyAgama" value="${escHtml(p.agama || '')}"></div>
        </div>
        <div class="grid-2">
            <div class="form-group"><label>Status Pernikahan</label>
                <select class="form-control" id="kyStatusNikah" onchange="toggleBukuNikahUpload(this.value)">
                    <option value="Lajang" ${p.statusNikah === 'Lajang' ? 'selected' : ''}>Lajang</option>
                    <option value="Menikah" ${p.statusNikah === 'Menikah' ? 'selected' : ''}>Menikah</option>
                    <option value="Cerai" ${p.statusNikah === 'Cerai' ? 'selected' : ''}>Cerai</option>
                </select>
            </div>
            <div class="form-group"><label>WhatsApp</label><input class="form-control" id="kyWa" value="${escHtml(p.whatsapp || '')}"></div>
        </div>
        <div class="form-group"><label>Email Pribadi</label><input class="form-control" type="email" id="kyEmail" value="${escHtml(p.email || '')}"></div>
        <div class="form-group"><label>Alamat Lengkap (Domisili)</label><textarea class="form-control" id="kyAlamat" rows="2">${escHtml(p.alamat || '')}</textarea></div>

        <div class="mb-16 mt-8 p-12" style="background:#f0f4ff; border-radius:10px; border:1px solid #d0d9ff">
            <div class="fw-700 mb-8" style="font-size:.85rem">📎 Upload Dokumen Pendukung (PDF/JPG/PNG)</div>
            <div class="grid-2" style="gap:15px">
                <div>
                    <label class="text-xs fw-700">KTP (Kartu Tanda Penduduk)</label>
                    <input type="file" id="fKtp" hidden onchange="handleKaryawanFile(this, '_kyKtpFile', 'prevKtp')">
                    <div class="flex gap-8 mt-4">
                        <button class="btn btn-xs btn-outline" onclick="document.getElementById('fKtp').click()">📁 Pilih</button>
                        ${renderFileBadge(p.ktpFile, 'prevKtp')}
                    </div>
                </div>
                <div>
                    <label class="text-xs fw-700">KK (Kartu Keluarga)</label>
                    <input type="file" id="fKk" hidden onchange="handleKaryawanFile(this, '_kyKkFile', 'prevKk')">
                    <div class="flex gap-8 mt-4">
                        <button class="btn btn-xs btn-outline" onclick="document.getElementById('fKk').click()">📁 Pilih</button>
                        ${renderFileBadge(p.kkFile, 'prevKk')}
                    </div>
                </div>
                <div>
                    <label class="text-xs fw-700">NPWP</label>
                    <input type="file" id="fNpwp" hidden onchange="handleKaryawanFile(this, '_kyNpwpFile', 'prevNpwp')">
                    <div class="flex gap-8 mt-4">
                        <button class="btn btn-xs btn-outline" onclick="document.getElementById('fNpwp').click()">📁 Pilih</button>
                        ${renderFileBadge(p.npwpFile, 'prevNpwp')}
                    </div>
                </div>
                <div id="boxBukuNikah" style="display:${p.statusNikah === 'Menikah' ? 'block' : 'none'}">
                    <label class="text-xs fw-700">Buku Nikah</label>
                    <input type="file" id="fNikah" hidden onchange="handleKaryawanFile(this, '_kyBukuNikahFile', 'prevNikah')">
                    <div class="flex gap-8 mt-4">
                        <button class="btn btn-xs btn-outline" onclick="document.getElementById('fNikah').click()">📁 Pilih</button>
                        ${renderFileBadge(p.bukuNikahFile, 'prevNikah')}
                    </div>
                </div>
                <div>
                    <label class="text-xs fw-700">CV (Curriculum Vitae)</label>
                    <input type="file" id="fCv" hidden onchange="handleKaryawanFile(this, '_kyCvFile', 'prevCv')">
                    <div class="flex gap-8 mt-4">
                        <button class="btn btn-xs btn-outline" onclick="document.getElementById('fCv').click()">📁 Pilih</button>
                        ${renderFileBadge(p.cvFile, 'prevCv')}
                    </div>
                </div>
            </div>
        </div>

        <div class="fw-700 mb-8 mt-16 color-primary" style="border-bottom:1px solid #eee; padding-bottom:4px">💰 Keuangan & Bank</div>
        <div class="grid-2">
          <div class="form-group"><label>Gaji Pokok</label><input class="form-control" type="number" id="kyGaji" value="${p.gajiPokok || 0}"></div>
          <div class="form-group"><label>Cabang</label><select class="form-control" id="kyCabang">${cOpts}</select></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>BPJS Kesehatan</label><input class="form-control" id="kyBpjsKes" value="${escHtml(p.bpjsKes || '')}"></div>
          <div class="form-group"><label>BPJS Ketenagakerjaan</label><input class="form-control" id="kyBpjsTk" value="${escHtml(p.bpjsTk || '')}"></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Nama Bank</label><input class="form-control" id="kyBank" value="${escHtml(p.namaBank || '')}" placeholder="BCA, Mandiri, dll"></div>
          <div class="form-group"><label>No. Rekening</label><input class="form-control" id="kyRek" value="${escHtml(p.noRekening || '')}"></div>
        </div>

        <button class="btn btn-primary mt-16" style="width:100%; padding:15px; font-weight:700" onclick="simpanKaryawan('${id || ''}')">💾 Simpan Data Karyawan</button>
    </div>`,
    true
  );
}

function toggleBukuNikahUpload(val) {
    const box = document.getElementById('boxBukuNikah');
    if (box) box.style.display = (val === 'Menikah') ? 'block' : 'none';
}

function handleKaryawanFile(input, targetVar, previewId) {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast("File terlalu besar (maks 10MB)", "warning");

    const reader = new FileReader();
    reader.onload = (e) => {
        window[targetVar] = {
            name: file.name,
            type: file.type,
            size: file.size,
            data: e.target.result
        };
        const prev = document.getElementById(previewId);
        if (prev) {
            prev.innerHTML = `<span class="badge badge-success">✓ ${escHtml(file.name.substring(0, 12))}...</span>`;
        }
    };
    reader.readAsDataURL(file);
}

function previewKaryawanFoto(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      const size = Math.min(img.width, img.height);
      const sx = (img.width - size) / 2, sy = (img.height - size) / 2;
      ctx.drawImage(img, sx, sy, size, size, 0, 0, 300, 300);
      window._kyFoto = canvas.toDataURL('image/jpeg', 0.8);
      document.getElementById('kyFotoPreview').innerHTML = `<img src="${window._kyFoto}" style="width:100%;height:100%;object-fit:cover">`;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function simpanKaryawan(id) {
  const deptTambahanEls = document.querySelectorAll('input[name="kyDeptTambahan"]:checked');
  const departemenTambahan = Array.from(deptTambahanEls).map(el => el.value);

  const data = {
    nip: document.getElementById('kyNip').value.trim(),
    nama: document.getElementById('kyNama').value.trim(),
    departemen: document.getElementById('kyDept').value,
    departemenTambahan: departemenTambahan,
    posisi: document.getElementById('kyPos').value,
    atasan: document.getElementById('kyAtasan').value,
    tipeKaryawan: document.getElementById('kyTipe').value,
    status: document.getElementById('kyStatus').value,
    tanggalMasuk: document.getElementById('kyMasuk').value,
    gradeJabatan: document.getElementById('kyGrade').value.trim(),

    // Additional fields
    nik: document.getElementById('kyNik').value.trim(),
    npwp: document.getElementById('kyNpwp').value.trim(),
    tempatLahir: document.getElementById('kyTempatLahir').value.trim(),
    tanggalLahir: document.getElementById('kyLahir').value,
    gender: document.getElementById('kyGender').value,
    agama: document.getElementById('kyAgama').value.trim(),
    statusNikah: document.getElementById('kyStatusNikah').value,
    alamat: document.getElementById('kyAlamat').value.trim(),

    email: document.getElementById('kyEmail').value.trim(),
    whatsapp: document.getElementById('kyWa').value.trim(),
    gajiPokok: Number(document.getElementById('kyGaji').value) || 0,
    cabang: document.getElementById('kyCabang').value,

    // Bank fields
    bpjsKes: document.getElementById('kyBpjsKes').value.trim(),
    bpjsTk: document.getElementById('kyBpjsTk').value.trim(),
    namaBank: document.getElementById('kyBank').value.trim(),
    noRekening: document.getElementById('kyRek').value.trim(),

    // Document fields - only update if provided
    ktpFile: window._kyKtpFile || null,
    kkFile: window._kyKkFile || null,
    npwpFile: window._kyNpwpFile || null,
    bukuNikahFile: window._kyBukuNikahFile || null,
    cvFile: window._kyCvFile || null,

    updatedAt: new Date().toISOString(),
  };

  // Prevent overwriting with null if editing and no new file uploaded
  if (id) {
      if (!window._kyKtpFile) delete data.ktpFile;
      if (!window._kyKkFile) delete data.kkFile;
      if (!window._kyNpwpFile) delete data.npwpFile;
      if (!window._kyBukuNikahFile) delete data.bukuNikahFile;
      if (!window._kyCvFile) delete data.cvFile;
  }
  if (window._kyFoto) data.foto = window._kyFoto;
  if (!data.nama || !data.nip) return toast('Nama & NIP wajib diisi', 'warning');

  try {
    let savedDocId = id;
    if (id) {
      await db.collection('hrd_karyawan').doc(id).update(data);
    } else {
      const docRef = await db.collection('hrd_karyawan').add({ ...data, createdAt: new Date().toISOString() });
      savedDocId = docRef.id;
    }

    // Sync department and additional divisions to user account
    try {
      const userSnap = await db.collection('hrd_users').get();
      userSnap.forEach(async (uDoc) => {
        const uData = uDoc.data();
        const matchId = uData.linkedKaryawan === savedDocId;
        const matchNama = (uData.nama || '').toLowerCase().trim() === data.nama.toLowerCase().trim();
        const matchNip = uData.nip && data.nip && uData.nip === data.nip;
        if (matchId || matchNama || matchNip) {
          await db.collection('hrd_users').doc(uDoc.id).update({
            departemen: data.departemen,
            departemenTambahan: data.departemenTambahan,
            posisi: data.posisi,
            gradeJabatan: data.gradeJabatan,
            updatedAt: new Date().toISOString()
          });
          if (currentUser.id === uDoc.id) {
            currentUser.departemen = data.departemen;
            currentUser.departemenTambahan = data.departemenTambahan;
            localStorage.setItem('hrd_session', JSON.stringify(currentUser));
          }
        }
      });
    } catch (uErr) {
      console.warn("User sync err:", uErr);
    }

    closeModalDirect();
    toast('Data karyawan berhasil disimpan', 'success');
    renderKaryawan();
    // Clear temp files
    window._kyFoto = null;
    window._kyKtpFile = null;
    window._kyKkFile = null;
    window._kyNpwpFile = null;
    window._kyBukuNikahFile = null;
    window._kyCvFile = null;
  } catch (e) {
    toast('Gagal menyimpan: ' + e.message, 'error');
  }
}

async function renderDepartemen() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  const isBOD = currentUser.role === 'bod';
  main.innerHTML = `<div class="page-title"><span>${renderBackButton()}🏢 Departemen</span>${!isBOD ? '<button class="btn btn-primary btn-sm" onclick="modalDept()">+ Tambah</button>' : ''}</div><div class="card"><div class="table-wrap"><table><thead><tr><th>Kode</th><th>Nama Departemen</th><th>Manager/Head</th><th>Aksi</th></tr></thead><tbody id="tblDept"></tbody></table></div></div>`;
  const snap = await db.collection('hrd_departemen').get();
  let h = '';
  snap.forEach((d) => {
    const p = d.data();
    h += `<tr><td>${escHtml(p.kode || '-')}</td><td class="fw-700">${escHtml(p.nama)}</td><td>${escHtml(p.manager || '-')}</td><td>${!isBOD ? `<button class="btn btn-xs btn-info" onclick="modalDept('${d.id}')">✏️</button> <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_departemen','${d.id}','departemen')">🗑️</button>` : '-'}</td></tr>`;
  });
  document.getElementById('tblDept').innerHTML = h || '<tr><td colspan="4" class="text-center">Belum ada</td></tr>';
}

function modalDept(id) {
  if (id) db.collection('hrd_departemen').doc(id).get().then((d) => showDeptForm(id, d.data()));
  else showDeptForm(null, {});
}
function showDeptForm(id, p) {
  openModal(`<div class="modal-title">${id ? 'Edit' : 'Tambah'} Departemen</div><div class="form-group"><label>Kode</label><input class="form-control" id="dpKode" value="${escHtml(p.kode || '')}"></div><div class="form-group"><label>Nama Departemen</label><input class="form-control" id="dpNama" value="${escHtml(p.nama || '')}"></div><div class="form-group"><label>Manager / Head</label><input class="form-control" id="dpMgr" value="${escHtml(p.manager || '')}"></div><button class="btn btn-primary" onclick="simpanDept('${id || ''}')">Simpan</button>`);
}
async function simpanDept(id) {
  const data = { kode: document.getElementById('dpKode').value, nama: document.getElementById('dpNama').value, manager: document.getElementById('dpMgr').value, updatedAt: new Date().toISOString() };
  if (!data.nama) return toast('Nama wajib', 'warning');
  if (id) await db.collection('hrd_departemen').doc(id).update(data);
  else await db.collection('hrd_departemen').add({ ...data, createdAt: new Date().toISOString() });
  closeModalDirect();
  toast('Disimpan', 'success');
  renderDepartemen();
}

async function renderPosisi() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  const isBOD = currentUser.role === 'bod';
  main.innerHTML = `<div class="page-title"><span>${renderBackButton()}💼 Posisi</span>${!isBOD ? '<div class="flex gap-8"><button class="btn btn-info btn-sm" onclick="syncAllKaryawanGrade()">🔄 Sinkron Grade</button><button class="btn btn-primary btn-sm" onclick="modalPosisi()">+ Tambah</button></div>' : ''}</div><div class="card"><div class="table-wrap"><table><thead><tr><th>Nama Posisi</th><th>Grade</th><th>Gapok Standar</th><th>Aksi</th></tr></thead><tbody id="tblPosisi"></tbody></table></div></div>`;
  const snap = await db.collection('hrd_posisi').get();
  let h = '';
  snap.forEach((d) => {
    const p = d.data();
    h += `<tr><td class="fw-700">${escHtml(p.nama)}</td><td><span class="badge badge-info">${escHtml(p.grade || '-')}</span></td><td>${formatCurrency(p.gapok || 0)}</td><td>${!isBOD ? `<button class="btn btn-xs btn-info" onclick="modalPosisi('${d.id}')">✏️</button> <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_posisi','${d.id}','posisi')">🗑️</button>` : '-'}</td></tr>`;
  });
  document.getElementById('tblPosisi').innerHTML = h || '<tr><td colspan="4" class="text-center">Belum ada</td></tr>';
}

function modalPosisi(id) {
  if (id) db.collection('hrd_posisi').doc(id).get().then((d) => showPosisiForm(id, d.data()));
  else showPosisiForm(null, {});
}
function showPosisiForm(id, p) {
  openModal(`<div class="modal-title">${id ? 'Edit' : 'Tambah'} Posisi</div><div class="form-group"><label>Nama Posisi</label><input class="form-control" id="psNama" value="${escHtml(p.nama || '')}"></div><div class="form-group"><label>Grade</label><input class="form-control" id="psGrade" value="${escHtml(p.grade || '')}" placeholder="Contoh: Manager, Staff, Leader"></div><div class="form-group"><label>Gapok Standar</label><input class="form-control" type="number" id="psGapok" value="${p.gapok || 0}"></div><button class="btn btn-primary" onclick="simpanPosisi('${id || ''}')">Simpan</button>`);
}
async function simpanPosisi(id) {
  const data = { nama: document.getElementById('psNama').value, grade: document.getElementById('psGrade').value, gapok: Number(document.getElementById('psGapok').value) || 0, updatedAt: new Date().toISOString() };
  if (!data.nama) return toast('Nama wajib', 'warning');
  if (id) await db.collection('hrd_posisi').doc(id).update(data);
  else await db.collection('hrd_posisi').add({ ...data, createdAt: new Date().toISOString() });
  closeModalDirect();
  toast('Disimpan', 'success');
  renderPosisi();
}

async function renderCabang() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  main.innerHTML = `<div class="page-title"><span>${renderBackButton()}🏛️ Cabang</span><button class="btn btn-primary btn-sm" onclick="modalCabang()">+ Tambah</button></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Nama Cabang</th><th>Alamat</th><th>Aksi</th></tr></thead><tbody id="tblCabang"></tbody></table></div></div>`;
  const snap = await db.collection('hrd_cabang').get();
  let h = '';
  snap.forEach((d) => {
    const p = d.data();
    h += `<tr><td class="fw-700">${escHtml(p.nama)}</td><td>${escHtml(p.alamat || '-')}</td><td><button class="btn btn-xs btn-info" onclick="modalCabang('${d.id}')">✏️</button> <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_cabang','${d.id}','cabang')">🗑️</button></td></tr>`;
  });
  document.getElementById('tblCabang').innerHTML = h || '<tr><td colspan="3" class="text-center">Belum ada</td></tr>';
}
function modalCabang(id) {
  if (id) db.collection('hrd_cabang').doc(id).get().then((d) => showCabangForm(id, d.data()));
  else showCabangForm(null, {});
}
function showCabangForm(id, p) {
  openModal(`<div class="modal-title">${id ? 'Edit' : 'Tambah'} Cabang</div><div class="form-group"><label>Nama Cabang</label><input class="form-control" id="cbNama" value="${escHtml(p.nama || '')}"></div><div class="form-group"><label>Alamat</label><textarea class="form-control" id="cbAlamat">${escHtml(p.alamat || '')}</textarea></div><button class="btn btn-primary" onclick="simpanCabang('${id || ''}')">Simpan</button>`);
}
async function simpanCabang(id) {
  const data = { nama: document.getElementById('cbNama').value, alamat: document.getElementById('cbAlamat').value, updatedAt: new Date().toISOString() };
  if (!data.nama) return toast('Nama wajib', 'warning');
  if (id) await db.collection('hrd_cabang').doc(id).update(data);
  else await db.collection('hrd_cabang').add({ ...data, createdAt: new Date().toISOString() });
  closeModalDirect();
  toast('Disimpan', 'success');
  renderCabang();
}

async function renderKaryawan() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  const isBOD = currentUser.role === 'bod';
  main.innerHTML = `<div class="page-title"><span>👥 Data Karyawan</span>${!isBOD ? '<div><button class="btn btn-primary btn-sm" onclick="modalKaryawan()">+ Tambah</button> <button class="btn btn-outline btn-sm" onclick="modalImportKaryawan()">⬇️ Import</button></div>' : ''}</div><div class="card mb-16"><div style="display:flex;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:200px"><input class="form-control" placeholder="🔍 Cari nama/NIP..." id="searchKary" oninput="filterKaryawan()"></div><select class="form-control" style="width:180px" id="filterDept" onchange="filterKaryawan()"><option value="">Semua Dept</option></select></div></div><div class="card"><div class="table-wrap"><table><thead><tr><th>NIP</th><th>Nama</th><th>Departemen</th><th>Posisi</th><th>Masa Kerja</th><th>Kontrak</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="tblKaryawan"></tbody></table></div></div>`;
  const depts = await db.collection('hrd_departemen').get();
  let dOpts = '<option value="">Semua Dept</option>';
  depts.forEach((d) => (dOpts += `<option value="${d.data().nama}">${d.data().nama}</option>`));
  document.getElementById('filterDept').innerHTML = dOpts;
  loadKaryawanTable();
}

async function loadKaryawanTable() {
  const unsub = db.collection('hrd_karyawan').onSnapshot((snap) => {
      window._allKaryawan = [];
      snap.forEach((d) => window._allKaryawan.push({ id: d.id, ...d.data() }));
      filterKaryawan();
  });
  if (typeof unsubscribers !== 'undefined') unsubscribers.push(unsub);
}

function filterKaryawan() {
  const q = document.getElementById('searchKary').value.toLowerCase();
  const dept = document.getElementById('filterDept').value;
  const isBOD = currentUser.role === 'bod';
  const filtered = window._allKaryawan.filter((k) => {
    const matchQ = (k.nama || '').toLowerCase().includes(q) || (k.nip || '').toLowerCase().includes(q);
    const matchDept = !dept || k.departemen === dept;
    return matchQ && matchDept;
  });
  filtered.sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
  let h = '';
  filtered.forEach((k) => {
    const status = k.status === 'aktif' ? '<span class="badge badge-success">aktif</span>' : `<span class="badge badge-danger">Nonaktif (${k.status || 'Resign'})</span>`;
    h += `<tr><td>${escHtml(k.nip || '-')}</td><td class="fw-700">${escHtml(k.nama)}</td><td>${escHtml(k.departemen || '-')}</td><td>${escHtml(k.posisi || '-')}</td><td>${hitungMasaKerja(k.tanggalMasuk)}</td><td>${escHtml(k.tipeKaryawan || '-')}</td><td>${status}</td><td><button class="btn btn-xs btn-info" onclick="viewKaryawan('${k.id}')">👁️</button>${!isBOD ? ` <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_karyawan','${k.id}','karyawan')">🗑️</button>` : ''}</td></tr>`;
  });
  document.getElementById('tblKaryawan').innerHTML = h || '<tr><td colspan="8" class="text-center">Tidak ada data</td></tr>';
}

async function viewKaryawan(id) {
  const k = window._allKaryawan.find((x) => x.id === id);
  if (!k) return;
  const isBOD = currentUser.role === 'bod';

  // Fetch documents from the central document collection (Image 1 source)
  let systemDocs = [];
  try {
      const docSnap = await db.collection("hrd_dokumen_karyawan").where("karyawanId", "==", id).get();
      docSnap.forEach(d => systemDocs.push({ id: d.id, ...d.data() }));
  } catch (e) {
      console.warn("Failed to fetch system docs:", e);
  }

  const renderDocLink = (file, label) => {
      // Check if file exists directly in employee record
      if (file && file.data) {
          return `<button class="btn btn-xs btn-outline" onclick="viewEviden('${encodeURIComponent(JSON.stringify(file))}')" style="padding:4px 8px">👁️ Lihat ${label}</button>`;
      }

      // Fallback: Check if document exists in synced system documents (hrd_dokumen_karyawan)
      const sysDoc = systemDocs.find(d => (d.tipeDokumen || '').toUpperCase() === label.toUpperCase());
      if (sysDoc) {
          const fileObj = {
              name: sysDoc.fileName,
              data: sysDoc.fileURL || sysDoc.fileData,
              type: (sysDoc.fileName || '').toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'
          };
          return `<button class="btn btn-xs btn-outline" onclick="viewEviden('${encodeURIComponent(JSON.stringify(fileObj))}')" style="padding:4px 8px">👁️ Lihat ${label}</button>`;
      }

      return `<div class="color-gray" style="font-size:.75rem">❌ No ${label}</div>`;
  };

  const renderSystemDoc = (doc) => {
      return `<div class="card mb-4 p-8 flex" style="justify-content:space-between; align-items:center; background:#fff; border:1px solid #eee">
        <div>
            <span class="badge badge-info text-xs">${escHtml(doc.tipeDokumen)}</span>
            <span class="text-xs fw-700 ml-4">${escHtml(doc.fileName)}</span>
        </div>
        <button class="btn btn-xs btn-success" onclick="viewEviden('${encodeURIComponent(JSON.stringify({name: doc.fileName, data: doc.fileURL || doc.fileData, type: (doc.fileName || '').endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'}))}')">👁️</button>
      </div>`;
  };

  let html = `<div class="modal-title">Profil Karyawan</div>
    <div style="max-height:80vh; overflow-y:auto; padding-right:10px">
        <div style="display:flex;gap:20px;flex-wrap:wrap;margin-bottom:20px;background:#f8f9ff;padding:15px;border-radius:12px;border:1px solid #d0d9ff">
            <div style="width:120px;height:120px;border-radius:12px;overflow:hidden;background:#eee;border:2px solid var(--primary)">
                ${k.foto ? `<img src="${k.foto}" style="width:100%;height:100%;object-fit:cover">` : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:3rem">👤</div>'}
            </div>
            <div style="flex:1">
                <h3 style="margin:0;color:var(--primary)">${escHtml(k.nama)}</h3>
                <p class="color-gray" style="margin:4px 0">${escHtml(k.posisi || '-')} — ${escHtml(k.departemen || '-')}</p>
                <div class="flex gap-8 mt-12">
                    <span class="badge badge-primary">Grade: ${escHtml(k.gradeJabatan || k.grade || '-')}</span>
                    <span class="badge badge-info">NIP: ${escHtml(k.nip || '-')}</span>
                </div>
            </div>
        </div>

        <div class="fw-700 mb-8 color-primary" style="border-bottom:1px solid #eee">📋 Info Kepegawaian</div>
        <div class="grid-2 mb-16" style="gap:12px;font-size:.85rem">
            <div><b>Tipe:</b> ${escHtml(k.tipeKaryawan || '-')}</div>
            <div><b>Status Kerja:</b> ${escHtml(k.status || 'aktif')}</div>
            <div><b>Tgl Masuk:</b> ${formatDate(k.tanggalMasuk)}</div>
            <div><b>Cabang:</b> ${escHtml(k.cabang || '-')}</div>
        </div>

        <div class="fw-700 mb-8 color-primary" style="border-bottom:1px solid #eee">📎 Berkas Kelengkapan (Upload)</div>
        <div class="mb-16">
            ${systemDocs.length > 0 ? systemDocs.map(renderSystemDoc).join('') : '<p class="text-xs color-gray">Belum ada dokumen yang diupload di modul Kontrak/Dokumen.</p>'}
        </div>

        <div class="fw-700 mb-8 color-primary" style="border-bottom:1px solid #eee">👤 Data Pribadi</div>
        <div class="grid-2 mb-16" style="gap:12px;font-size:.85rem">
            <div><b>WhatsApp:</b> ${escHtml(k.whatsapp || '-')}</div>
            <div><b>Email:</b> ${escHtml(k.email || '-')}</div>
            <div><b>Tempat Lahir:</b> ${escHtml(k.tempatLahir || '-')}</div>
            <div><b>Tgl Lahir:</b> ${formatDate(k.tanggalLahir)}</div>
            <div><b>Kelamin:</b> ${escHtml(k.gender || '-')}</div>
            <div><b>Agama:</b> ${escHtml(k.agama || '-')}</div>
            <div><b>Status Nikah:</b> ${escHtml(k.statusNikah || '-')}</div>
            <div><b>NIK (KTP):</b> ${escHtml(k.nik || '-')}</div>
            <div><b>NPWP:</b> ${escHtml(k.npwp || '-')}</div>
            <div style="grid-column: span 2"><b>Alamat:</b> ${escHtml(k.alamat || '-')}</div>
        </div>

        <div class="fw-700 mb-8 color-primary" style="border-bottom:1px solid #eee">💰 Keuangan & Bank</div>
        <div class="grid-2 mb-16" style="gap:12px;font-size:.85rem">
            <div><b>Gaji Pokok:</b> ${formatCurrency(k.gajiPokok || 0)}</div>
            <div><b>Nama Bank:</b> ${escHtml(k.namaBank || '-')}</div>
            <div><b>No. Rekening:</b> ${escHtml(k.noRekening || '-')}</div>
            <div><b>BPJS Kes:</b> ${escHtml(k.bpjsKes || '-')}</div>
            <div><b>BPJS TK:</b> ${escHtml(k.bpjsTk || '-')}</div>
        </div>

        <div class="fw-700 mb-8 color-primary" style="border-bottom:1px solid #eee">📎 Dokumen Profil</div>
        <div class="grid-2 mb-20" style="gap:10px">
            ${renderDocLink(k.ktpFile, 'KTP')}
            ${renderDocLink(k.kkFile, 'KK')}
            ${renderDocLink(k.npwpFile, 'NPWP')}
            ${k.statusNikah === 'Menikah' ? renderDocLink(k.bukuNikahFile, 'Buku Nikah') : ''}
            ${renderDocLink(k.cvFile, 'CV')}
        </div>

        <div class="mt-20 flex gap-8">
            ${!isBOD ? `<button class="btn btn-primary" onclick="modalKaryawan('${k.id}')">✏️ Edit Data</button>` : ''}
            <button class="btn btn-outline" onclick="closeModalDirect()">Tutup</button>
        </div>
    </div>`;
  openModal(html, true);
}

async function renderStrukturOrg() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  main.innerHTML = `<div class="page-title"><span>${renderBackButton()}🌳 Struktur Organisasi</span></div><div class="card" id="orgWrap">Memuat...</div>`;
  const snap = await db.collection('hrd_karyawan').get();
  const activeEmployees = [];
  snap.forEach((d) => {
    const p = d.data() || {};
    if ((p.status || 'aktif') !== 'aktif') return;
    activeEmployees.push({ id: d.id, ...p });
  });
  if (!activeEmployees.length) {
    document.getElementById('orgWrap').innerHTML = '<div class="empty-state"><div class="icon">🌳</div><p>Belum ada data karyawan</p></div>';
    return;
  }
  function normalizeText(v) {
    return (v || '').toLowerCase().trim();
  }
  function orgLevel(person) {
    const text = `${normalizeText(person.posisi)} ${normalizeText(person.gradeJabatan)} ${normalizeText(person.role)}`;
    if (text.includes('bod') || text.includes('founder') || text.includes('komisaris') || text.includes('direktur') || text.includes('director')) return 0;
    if (text.includes('general manager') || text === 'gm') return 1;
    if (text.includes('head') || text.includes('manager') || text.includes('kepala')) return 2;
    if (text.includes('leader') || text.includes('supervisor') || text.includes('spv') || text.includes('koordinator') || text.includes('coordinator')) return 3;
    return 4;
  }
  function extractTokens(person) {
    const raw = `${person.departemen || ''} ${person.posisi || ''}`
      .toLowerCase()
      .replace(/[^a-z0-9\s&/]/g, ' ');
    return raw
      .split(/[\s/&]+/)
      .map((x) => x.trim())
      .filter((x) => x && !['dan', 'divisi', 'dept', 'departemen', 'manager', 'head', 'general', 'direktur', 'director', 'komisaris', 'staff', 'senior'].includes(x));
  }
  function sortByName(list) {
    return [...list].sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
  }
  function buildAvatar(person, borderColor) {
    const encodedName = encodeURIComponent(person.nama || '-').replace(/'/g, '%27');
    const encodedPosisi = encodeURIComponent(person.posisi || '-').replace(/'/g, '%27');
    if (person.foto) {
      const fotoUrl = escHtml(person.foto);
      const encodedFoto = encodeURIComponent(person.foto).replace(/'/g, '%27');
      return `<img src="${fotoUrl}" class="org-avatar" style="border-color:${borderColor}" onclick="lihatFotoKaryawan(decodeURIComponent('${encodedFoto}'),decodeURIComponent('${encodedName}'),decodeURIComponent('${encodedPosisi}'))" title="Klik untuk memperbesar">`;
    }
    return `<div class="org-avatar org-avatar-fallback" style="border-color:${borderColor}">${escHtml((person.nama || '?').charAt(0).toUpperCase())}</div>`;
  }
  function buildNode(person, tone, extraHtml) {
    const tones = {
      commissioner: { bg: '#b94d4d', border: '#9e3f3f', text: '#fff' },
      director: { bg: '#9bbf4b', border: '#83a73b', text: '#17220f' },
      gm: { bg: '#56b7d2', border: '#3da3bf', text: '#0f2230' },
      manager: { bg: '#f4a14b', border: '#da8630', text: '#3a2108' },
      staff: { bg: '#f6f8fb', border: '#d9dee7', text: '#1b2430' },
    };
    const style = tones[tone] || tones.staff;
    const detail = extraHtml ? `<div class="org-node-extra">${extraHtml}</div>` : '';
    return `<div class="org-node" style="background:${style.bg};border-color:${style.border};color:${style.text}">
      ${buildAvatar(person, style.border)}
      <div class="org-node-name">${escHtml(person.nama || '-')}</div>
      <div class="org-node-role">${escHtml(person.posisi || person.gradeJabatan || '-')}</div>
      <div class="org-node-dept">${escHtml(person.departemen || 'IJEF')}</div>
      ${detail}
    </div>`;
  }
  function buildRow(title, list, tone, emptyText) {
    if (!list.length) {
      return `<div class="org-section"><div class="org-section-title">${escHtml(title)}</div><div class="org-empty">${escHtml(emptyText)}</div></div>`;
    }
    return `<div class="org-section"><div class="org-section-title">${escHtml(title)}</div><div class="org-row">${list.map((p) => buildNode(p, tone)).join('')}</div></div>`;
  }
  function findBestParent(person, parents) {
    if (!parents.length) return null;
    const childTokens = extractTokens(person);
    let best = parents[0];
    let bestScore = -1;
    parents.forEach((candidate) => {
      const parentTokens = extractTokens(candidate);
      const overlap = childTokens.filter((token) => parentTokens.includes(token)).length;
      const deptMatch = normalizeText(candidate.departemen) && normalizeText(candidate.departemen) === normalizeText(person.departemen) ? 2 : 0;
      const score = overlap + deptMatch;
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    });
    return best;
  }
  const sortedEmployees = sortByName(activeEmployees);
  const bods = sortedEmployees.filter((p) => orgLevel(p) === 0);
  const gms = sortedEmployees.filter((p) => orgLevel(p) === 1);
  const managers = sortedEmployees.filter((p) => orgLevel(p) === 2);
  const leaders = sortedEmployees.filter((p) => orgLevel(p) === 3);
  const staffs = sortedEmployees.filter((p) => orgLevel(p) === 4);
  const departmentGroups = {};
  sortedEmployees.forEach((person) => {
    const dept = person.departemen || 'Tanpa Departemen';
    if (!departmentGroups[dept]) departmentGroups[dept] = [];
    departmentGroups[dept].push(person);
  });
  const deptSummary = Object.keys(departmentGroups)
    .sort((a, b) => a.localeCompare(b))
    .map((dept) => {
      const members = sortByName(departmentGroups[dept]);
      const lead =
        members.find((p) => orgLevel(p) === 2) ||
        members.find((p) => orgLevel(p) === 1) ||
        members.find((p) => orgLevel(p) === 0) ||
        members.find((p) => orgLevel(p) === 3) ||
        members[0];
      return `<div class="org-dept-card">
        <div class="org-dept-title">${escHtml(dept)}</div>
        <div class="org-dept-meta">PIC: <b>${escHtml(lead?.nama || '-')}</b> • ${members.length} orang</div>
        <div class="org-dept-members">${members.map((m) => `<span class="org-chip">${escHtml(m.nama || '-')}</span>`).join('')}</div>
      </div>`;
    })
    .join('');
  const summaryHtml = `<div class="org-summary-grid">
    <div class="org-summary-card"><div class="org-summary-value">${activeEmployees.length}</div><div class="org-summary-label">Karyawan Aktif</div></div>
    <div class="org-summary-card"><div class="org-summary-value">${bods.length}</div><div class="org-summary-label">BOD</div></div>
    <div class="org-summary-card"><div class="org-summary-value">${gms.length + managers.length + leaders.length}</div><div class="org-summary-label">GM / Manager / Leader</div></div>
    <div class="org-summary-card"><div class="org-summary-value">${Object.keys(departmentGroups).length}</div><div class="org-summary-label">Departemen</div></div>
  </div>`;
  document.getElementById('orgWrap').innerHTML = `
    <style>
      .ijef-org-chart{display:flex;flex-direction:column;gap:20px}
      .org-summary-grid,.org-row,.org-dept-grid{display:flex;gap:16px;flex-wrap:wrap}
      .org-summary-card{flex:1;min-width:140px;background:#f7f9fc;border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px;text-align:center}
      .org-summary-value{font-size:1.35rem;font-weight:700;color:var(--primary)}
      .org-summary-label{font-size:.78rem;color:#5f6b7a}
      .org-section{display:flex;flex-direction:column;gap:12px}
      .org-section-title{font-weight:700;color:#334155;font-size:.82rem;text-transform:uppercase;letter-spacing:.06em;text-align:center}
      .org-row{justify-content:center;align-items:stretch}
      .org-row-manager{align-items:flex-start}
      .org-node{width:210px;max-width:100%;border:1px solid;border-radius:18px;padding:14px 14px 12px;box-shadow:0 10px 24px rgba(15,23,42,.08);display:flex;flex-direction:column;align-items:center;text-align:center}
      .org-avatar{width:68px;height:68px;border-radius:50%;object-fit:cover;border:3px solid;background:#fff;cursor:pointer}
      .org-avatar-fallback{display:flex;align-items:center;justify-content:center;font-size:1.4rem;font-weight:700;color:#334155}
      .org-node-name{margin-top:10px;font-weight:700;font-size:.9rem;line-height:1.25}
      .org-node-role{margin-top:4px;font-size:.76rem;line-height:1.3;opacity:.95}
      .org-node-dept{margin-top:6px;font-size:.72rem;line-height:1.3;opacity:.85}
      .org-node-extra{margin-top:8px;font-size:.7rem;font-weight:700;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.28)}
      .org-connector{width:2px;height:26px;background:#cbd5e1;margin:0 auto}
      .org-branch-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}
      .org-branch{background:#fbfcff;border:1px solid #dbe4f0;border-radius:18px;padding:18px 16px}
      .org-branch-head{display:flex;justify-content:center}
      .org-branch-line{width:2px;height:22px;background:#cbd5e1;margin:10px auto 12px}
      .org-empty{padding:14px 16px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:14px;color:#64748b;text-align:center;font-size:.82rem}
      .org-dept-grid{align-items:stretch}
      .org-dept-card{flex:1;min-width:240px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:16px}
      .org-dept-title{font-weight:700;color:#1e293b}
      .org-dept-meta{margin-top:6px;font-size:.76rem;color:#64748b}
      .org-dept-members{margin-top:12px;display:flex;gap:8px;flex-wrap:wrap}
      .org-chip{padding:6px 10px;background:#eef2ff;border-radius:999px;font-size:.74rem;color:#334155}
      @media (max-width:768px){
        .org-node{width:100%}
        .org-branch{padding:14px}
      }
    </style>
    <div class="ijef-org-chart">
      ${summaryHtml}
      ${buildRow('BOD', bods, 'commissioner', 'Belum ada data BOD')}
      ${bods.length && gms.length ? '<div class="org-connector"></div>' : ''}
      ${buildRow('General Manager', gms, 'gm', 'Belum ada data General Manager')}
      ${gms.length && managers.length ? '<div class="org-connector"></div>' : ''}
      ${buildRow('Manager', managers, 'manager', 'Belum ada data Manager')}
      ${managers.length && leaders.length ? '<div class="org-connector"></div>' : ''}
      ${buildRow('Leader', leaders, 'manager', 'Belum ada data Leader')}
      ${leaders.length && staffs.length ? '<div class="org-connector"></div>' : ''}
      ${buildRow('Staff', staffs, 'staff', 'Belum ada data Staff')}
      <div class="org-section">
        <div class="org-section-title">Ringkasan Divisi</div>
        <div class="org-dept-grid">${deptSummary}</div>
      </div>
    </div>`;
}

function parseChecklistText(raw) {
  return (raw || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((task) => ({ task, done: false }));
}

// == ONBOARDING WITH INTERACTIVE CHECKLIST =============================

async function renderOnboarding() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  main.innerHTML = `<div class="page-title">
    <span>${renderBackButton()}🚀 Onboarding</span>
    <button class="btn btn-primary btn-sm" onclick="modalOnboarding()">+ Tambah Onboarding</button>
  </div>
  <div class="card">
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nama Karyawan</th>
            <th>Tanggal Mulai</th>
            <th>Progress Checklist</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody id="tblOnboarding"></tbody>
      </table>
    </div>
  </div>`;

  const snap = await db.collection('hrd_onboarding').orderBy('createdAt', 'desc').get();
  let h = '';
  snap.forEach((d) => {
    const p = d.data();
    const total = Array.isArray(p.checklist) ? p.checklist.length : 0;
    const done = Array.isArray(p.checklist) ? p.checklist.filter((x) => x.done).length : 0;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const badgeClass = done === total && total > 0 ? 'badge-success' : (done > 0 ? 'badge-info' : 'badge-warning');

    h += `<tr>
      <td class="fw-700">${escHtml(p.nama || '-')}</td>
      <td>${formatDate(p.tanggalMulai)}</td>
      <td>
        <span class="badge ${badgeClass}" style="cursor:pointer;font-size:.8rem;padding:5px 10px" onclick="window.viewChecklistOnboarding('${d.id}')" title="Klik untuk ceklis tugas">
          📋 ${done}/${total} (${pct}%)
        </span>
      </td>
      <td>
        <div class="flex gap-4">
          <button class="btn btn-xs btn-info" onclick="window.viewChecklistOnboarding('${d.id}')">📋 Checklist</button>
          <button class="btn btn-xs btn-warning" onclick="modalOnboarding('${d.id}')">✏️ Edit</button>
          <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_onboarding','${d.id}','onboarding')">🗑️ Hapus</button>
        </div>
      </td>
    </tr>`;
  });
  document.getElementById('tblOnboarding').innerHTML = h || '<tr><td colspan="4" class="text-center color-gray">Belum ada data onboarding</td></tr>';
}

async function viewChecklistOnboarding(id) {
  const doc = await db.collection('hrd_onboarding').doc(id).get();
  if (!doc.exists) return toast('Data onboarding tidak ditemukan', 'warning');
  const p = doc.data() || {};
  const checklist = Array.isArray(p.checklist) ? p.checklist : [];
  const total = checklist.length;
  const doneCount = checklist.filter(x => x.done).length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  let itemsHtml = '';
  if (!total) {
    itemsHtml = '<p class="text-sm color-gray text-center py-12">Belum ada item checklist. Klik "Edit" untuk menambah tugas.</p>';
  } else {
    checklist.forEach((item, idx) => {
      itemsHtml += `
        <div style="display:flex;align-items:center;gap:12px;padding:12px 14px;background:${item.done ? '#f0fdf4' : '#fff'};border:1px solid ${item.done ? '#86efac' : '#e5e7eb'};border-radius:8px;margin-bottom:8px">
          <input type="checkbox" id="ob_chk_${idx}" ${item.done ? 'checked' : ''} onchange="window.toggleChecklistItemOnboarding('${id}', ${idx}, this.checked)" style="width:20px;height:20px;cursor:pointer;accent-color:var(--primary)">
          <label for="ob_chk_${idx}" style="cursor:pointer;flex-grow:1;font-size:.9rem;text-decoration:${item.done ? 'line-through' : 'none'};color:${item.done ? '#166534' : '#1f2937'};font-weight:${item.done ? '400' : '600'}">
            ${escHtml(item.task)}
          </label>
          <span class="badge ${item.done ? 'badge-success' : 'badge-secondary'}" style="font-size:.72rem">
            ${item.done ? '✓ Selesai' : 'Belum'}
          </span>
        </div>
      `;
    });
  }

  openModal(`
    <div class="modal-title">📋 Checklist Onboarding — ${escHtml(p.nama)}</div>
    <div style="max-height:75vh;overflow-y:auto;padding-right:6px">

      <div class="card mb-16" style="background:#f8f9ff;border-left:4px solid var(--primary);padding:14px">
        <div class="flex justify-between items-center mb-8">
          <div>
            <div class="fw-700 color-primary" style="font-size:1.05rem">${escHtml(p.nama)}</div>
            <div class="text-xs color-gray">Tanggal Mulai: <b>${formatDate(p.tanggalMulai)}</b></div>
          </div>
          <div class="text-right">
            <div class="fw-700 color-primary" style="font-size:1.1rem" id="obProgressPctText">${doneCount}/${total} (${pct}%)</div>
            <div class="text-xs color-gray">Progres Tugas</div>
          </div>
        </div>

        <div style="background:#e5e7eb;border-radius:10px;height:10px;overflow:hidden;width:100%">
          <div id="obProgressBar" style="background:var(--primary);height:100%;width:${pct}%;transition:width 0.3s"></div>
        </div>
      </div>

      <div class="fw-700 text-sm mb-8">Ceklis Tugas Onboarding:</div>
      <div id="obChecklistItemsWrap">${itemsHtml}</div>
    </div>

    <div class="flex gap-8 justify-end mt-16">
      <button class="btn btn-warning" onclick="closeModalDirect(); modalOnboarding('${id}')">✏️ Edit Tugas</button>
      <button class="btn btn-outline" onclick="closeModalDirect()">Tutup</button>
    </div>
  `, true);
}

async function toggleChecklistItemOnboarding(docId, index, isDone) {
  try {
    const ref = db.collection('hrd_onboarding').doc(docId);
    const doc = await ref.get();
    if (!doc.exists) return;
    const p = doc.data() || {};
    const checklist = Array.isArray(p.checklist) ? [...p.checklist] : [];
    if (checklist[index]) {
      checklist[index].done = isDone;
    }

    await ref.update({
      checklist: checklist,
      updatedAt: new Date().toISOString()
    });

    const doneCount = checklist.filter(x => x.done).length;
    const total = checklist.length;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    const pctText = document.getElementById('obProgressPctText');
    const bar = document.getElementById('obProgressBar');
    if (pctText) pctText.innerText = `${doneCount}/${total} (${pct}%)`;
    if (bar) bar.style.width = `${pct}%`;

    const label = document.querySelector(`label[for="ob_chk_${index}"]`);
    if (label) {
      label.style.textDecoration = isDone ? 'line-through' : 'none';
      label.style.color = isDone ? '#166534' : '#1f2937';
      label.style.fontWeight = isDone ? '400' : '600';
    }

    toast(isDone ? `✅ Tugas "${checklist[index]?.task}" ditandai selesai!` : `Tugas "${checklist[index]?.task}" ditandai belum selesai`, isDone ? 'success' : 'info');
    renderOnboarding();
  } catch (e) {
    console.error('toggleChecklistItemOnboarding err:', e);
    toast('Gagal memperbarui checklist', 'error');
  }
}

async function modalOnboarding(id) {
  try {
    const [kSnap, docSnap] = await Promise.all([
      db.collection('hrd_karyawan').get(),
      id ? db.collection('hrd_onboarding').doc(id).get() : Promise.resolve(null)
    ]);

    const karyawanList = [];
    kSnap.forEach(d => karyawanList.push({ id: d.id, ...d.data() }));

    const p = docSnap && docSnap.exists ? { id: docSnap.id, ...docSnap.data() } : {};
    showOnboardingForm(id, p, karyawanList);
  } catch (e) {
    console.error('modalOnboarding err:', e);
    toast('Gagal memuat data onboarding', 'error');
  }
}

function showOnboardingForm(id, p, karyawanList = []) {
  const checklist = Array.isArray(p.checklist) && p.checklist.length ? p.checklist.map((x) => x.task).join('\n') : 'Orientasi perusahaan\nSetup akun kerja\nPengenalan tim\nReview SOP';

  let opts = '<option value="">-- Pilih Karyawan Dari Database --</option>';
  karyawanList.forEach(k => {
    const isSel = (p.karyawanId && p.karyawanId === k.id) || (p.nama && p.nama.toLowerCase().trim() === (k.nama || '').toLowerCase().trim());
    opts += `<option value="${k.id}" data-nama="${escHtml(k.nama || '')}" data-posisi="${escHtml(k.posisi || '')}" data-dept="${escHtml(k.departemen || '')}" ${isSel ? 'selected' : ''}>${escHtml(k.nama)} — ${escHtml(k.posisi || '-')} (${escHtml(k.departemen || '-')})</option>`;
  });

  openModal(
    `<div class="modal-title">${id ? 'Edit' : 'Tambah'} Onboarding</div>
    <div style="max-height:78vh;overflow-y:auto;padding-right:6px">
      <div class="form-group mb-8">
        <label>Pilih Karyawan dari Database *</label>
        <select class="form-control" id="obKaryawanSelect" onchange="window.onSelectKaryawanOnboarding()">
          ${opts}
        </select>
      </div>

      <div class="grid-2 mb-8">
        <div class="form-group"><label>Nama Karyawan *</label><input class="form-control" id="obNama" value="${escHtml(p.nama || '')}" placeholder="Otomatis dari pilihan karyawan..."></div>
        <div class="form-group"><label>Tanggal Mulai</label><input class="form-control" type="date" id="obTanggal" value="${p.tanggalMulai || todayStr()}"></div>
      </div>

      <div class="grid-2 mb-8">
        <div class="form-group"><label>Posisi (Otomatis)</label><input class="form-control" id="obPosisi" value="${escHtml(p.posisi || '')}" placeholder="Otomatis..." readonly style="background:#f0f0f0"></div>
        <div class="form-group"><label>Departemen (Otomatis)</label><input class="form-control" id="obDepartemen" value="${escHtml(p.departemen || '')}" placeholder="Otomatis..." readonly style="background:#f0f0f0"></div>
      </div>

      <div class="form-group mb-12"><label>Daftar Tugas Checklist (1 baris = 1 item tugas)</label><textarea class="form-control" id="obChecklist" rows="6">${escHtml(checklist)}</textarea></div>
    </div>

    <button class="btn btn-primary mt-8" style="width:100%" onclick="simpanOnboarding('${id || ''}')">💾 Simpan Onboarding</button>`
  );
}

window.onSelectKaryawanOnboarding = function() {
  const sel = document.getElementById('obKaryawanSelect');
  if (!sel) return;
  const opt = sel.options[sel.selectedIndex];
  if (!opt || !sel.value) return;

  const nama = opt.dataset.nama || '';
  const posisi = opt.dataset.posisi || '';
  const dept = opt.dataset.dept || '';

  const elNama = document.getElementById('obNama');
  const elPosisi = document.getElementById('obPosisi');
  const elDept = document.getElementById('obDepartemen');

  if (elNama) elNama.value = nama;
  if (elPosisi) elPosisi.value = posisi;
  if (elDept) elDept.value = dept;
};

async function simpanOnboarding(id) {
  const sel = document.getElementById('obKaryawanSelect');
  const opt = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;

  const data = {
    nama: document.getElementById('obNama').value.trim(),
    posisi: document.getElementById('obPosisi')?.value.trim() || opt?.dataset?.posisi || '',
    departemen: document.getElementById('obDepartemen')?.value.trim() || opt?.dataset?.dept || '',
    karyawanId: sel?.value || '',
    tanggalMulai: document.getElementById('obTanggal').value,
    checklist: parseChecklistText(document.getElementById('obChecklist').value),
    updatedAt: new Date().toISOString(),
  };
  if (!data.nama) return toast('Pilih atau isi nama karyawan', 'warning');
  if (id) {
    const old = (await db.collection('hrd_onboarding').doc(id).get()).data() || {};
    const oldMap = {};
    (old.checklist || []).forEach((x) => (oldMap[(x.task || '').trim().toLowerCase()] = !!x.done));
    data.checklist = data.checklist.map((x) => ({ ...x, done: oldMap[(x.task || '').trim().toLowerCase()] || false }));
    await db.collection('hrd_onboarding').doc(id).update(data);
  } else {
    await db.collection('hrd_onboarding').add({ ...data, createdAt: new Date().toISOString() });
  }
  closeModalDirect();
  toast('Data onboarding disimpan', 'success');
  renderOnboarding();
}

// == OFFBOARDING WITH INTERACTIVE CHECKLIST ============================

async function renderOffboarding() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  main.innerHTML = `<div class="page-title">
    <span>${renderBackButton()}📦 Offboarding</span>
    <button class="btn btn-primary btn-sm" onclick="modalOffboarding()">+ Tambah Offboarding</button>
  </div>
  <div class="card">
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nama Karyawan</th>
            <th>Tanggal Keluar</th>
            <th>Progress Checklist</th>
            <th>Alasan</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody id="tblOffboarding"></tbody>
      </table>
    </div>
  </div>`;

  const snap = await db.collection('hrd_offboarding').orderBy('createdAt', 'desc').get();
  let h = '';
  snap.forEach((d) => {
    const p = d.data();
    const total = Array.isArray(p.checklist) ? p.checklist.length : 0;
    const done = Array.isArray(p.checklist) ? p.checklist.filter((x) => x.done).length : 0;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const badgeClass = done === total && total > 0 ? 'badge-success' : (done > 0 ? 'badge-info' : 'badge-warning');

    h += `<tr>
      <td class="fw-700">${escHtml(p.nama || '-')}</td>
      <td>${formatDate(p.tanggalKeluar)}</td>
      <td>
        <span class="badge ${badgeClass}" style="cursor:pointer;font-size:.8rem;padding:5px 10px" onclick="window.viewChecklistOffboarding('${d.id}')" title="Klik untuk ceklis tugas">
          📋 ${done}/${total} (${pct}%)
        </span>
      </td>
      <td>${escHtml(p.alasan || '-')}</td>
      <td>
        <div class="flex gap-4">
          <button class="btn btn-xs btn-info" onclick="window.viewChecklistOffboarding('${d.id}')">📋 Checklist</button>
          <button class="btn btn-xs btn-warning" onclick="modalOffboarding('${d.id}')">✏️ Edit</button>
          <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_offboarding','${d.id}','offboarding')">🗑️ Hapus</button>
        </div>
      </td>
    </tr>`;
  });
  document.getElementById('tblOffboarding').innerHTML = h || '<tr><td colspan="5" class="text-center color-gray">Belum ada data offboarding</td></tr>';
}

async function viewChecklistOffboarding(id) {
  const doc = await db.collection('hrd_offboarding').doc(id).get();
  if (!doc.exists) return toast('Data offboarding tidak ditemukan', 'warning');
  const p = doc.data() || {};
  const checklist = Array.isArray(p.checklist) ? p.checklist : [];
  const total = checklist.length;
  const doneCount = checklist.filter(x => x.done).length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  let itemsHtml = '';
  if (!total) {
    itemsHtml = '<p class="text-sm color-gray text-center py-12">Belum ada item checklist. Klik "Edit" untuk menambah tugas.</p>';
  } else {
    checklist.forEach((item, idx) => {
      itemsHtml += `
        <div style="display:flex;align-items:center;gap:12px;padding:12px 14px;background:${item.done ? '#f0fdf4' : '#fff'};border:1px solid ${item.done ? '#86efac' : '#e5e7eb'};border-radius:8px;margin-bottom:8px">
          <input type="checkbox" id="of_chk_${idx}" ${item.done ? 'checked' : ''} onchange="window.toggleChecklistItemOffboarding('${id}', ${idx}, this.checked)" style="width:20px;height:20px;cursor:pointer;accent-color:var(--primary)">
          <label for="of_chk_${idx}" style="cursor:pointer;flex-grow:1;font-size:.9rem;text-decoration:${item.done ? 'line-through' : 'none'};color:${item.done ? '#166534' : '#1f2937'};font-weight:${item.done ? '400' : '600'}">
            ${escHtml(item.task)}
          </label>
          <span class="badge ${item.done ? 'badge-success' : 'badge-secondary'}" style="font-size:.72rem">
            ${item.done ? '✓ Selesai' : 'Belum'}
          </span>
        </div>
      `;
    });
  }

  openModal(`
    <div class="modal-title">📋 Checklist Offboarding — ${escHtml(p.nama)}</div>
    <div style="max-height:75vh;overflow-y:auto;padding-right:6px">

      <div class="card mb-16" style="background:#f8f9ff;border-left:4px solid var(--primary);padding:14px">
        <div class="flex justify-between items-center mb-8">
          <div>
            <div class="fw-700 color-primary" style="font-size:1.05rem">${escHtml(p.nama)}</div>
            <div class="text-xs color-gray">Tanggal Keluar: <b>${formatDate(p.tanggalKeluar)}</b> | Alasan: <b>${escHtml(p.alasan || '-')}</b></div>
          </div>
          <div class="text-right">
            <div class="fw-700 color-primary" style="font-size:1.1rem" id="ofProgressPctText">${doneCount}/${total} (${pct}%)</div>
            <div class="text-xs color-gray">Progres Tugas</div>
          </div>
        </div>

        <div style="background:#e5e7eb;border-radius:10px;height:10px;overflow:hidden;width:100%">
          <div id="ofProgressBar" style="background:var(--primary);height:100%;width:${pct}%;transition:width 0.3s"></div>
        </div>
      </div>

      <div class="fw-700 text-sm mb-8">Ceklis Tugas Offboarding:</div>
      <div id="ofChecklistItemsWrap">${itemsHtml}</div>
    </div>

    <div class="flex gap-8 justify-end mt-16">
      <button class="btn btn-warning" onclick="closeModalDirect(); modalOffboarding('${id}')">✏️ Edit Tugas</button>
      <button class="btn btn-outline" onclick="closeModalDirect()">Tutup</button>
    </div>
  `, true);
}

async function toggleChecklistItemOffboarding(docId, index, isDone) {
  try {
    const ref = db.collection('hrd_offboarding').doc(docId);
    const doc = await ref.get();
    if (!doc.exists) return;
    const p = doc.data() || {};
    const checklist = Array.isArray(p.checklist) ? [...p.checklist] : [];
    if (checklist[index]) {
      checklist[index].done = isDone;
    }

    await ref.update({
      checklist: checklist,
      updatedAt: new Date().toISOString()
    });

    const doneCount = checklist.filter(x => x.done).length;
    const total = checklist.length;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    const pctText = document.getElementById('ofProgressPctText');
    const bar = document.getElementById('ofProgressBar');
    if (pctText) pctText.innerText = `${doneCount}/${total} (${pct}%)`;
    if (bar) bar.style.width = `${pct}%`;

    const label = document.querySelector(`label[for="of_chk_${index}"]`);
    if (label) {
      label.style.textDecoration = isDone ? 'line-through' : 'none';
      label.style.color = isDone ? '#166534' : '#1f2937';
      label.style.fontWeight = isDone ? '400' : '600';
    }

    toast(isDone ? `✅ Tugas "${checklist[index]?.task}" ditandai selesai!` : `Tugas "${checklist[index]?.task}" ditandai belum selesai`, isDone ? 'success' : 'info');
    renderOffboarding();
  } catch (e) {
    console.error('toggleChecklistItemOffboarding err:', e);
    toast('Gagal memperbarui checklist', 'error');
  }
}

async function modalOffboarding(id) {
  try {
    const [kSnap, docSnap] = await Promise.all([
      db.collection('hrd_karyawan').get(),
      id ? db.collection('hrd_offboarding').doc(id).get() : Promise.resolve(null)
    ]);

    const karyawanList = [];
    kSnap.forEach(d => karyawanList.push({ id: d.id, ...d.data() }));

    const p = docSnap && docSnap.exists ? { id: docSnap.id, ...docSnap.data() } : {};
    showOffboardingForm(id, p, karyawanList);
  } catch (e) {
    console.error('modalOffboarding err:', e);
    toast('Gagal memuat data offboarding', 'error');
  }
}

function showOffboardingForm(id, p, karyawanList = []) {
  const defaultChecklist = ['Serah terima tugas', 'Pengembalian aset', 'Deaktivasi akun', 'Exit interview', 'Surat referensi'];
  const checklist = Array.isArray(p.checklist) && p.checklist.length ? p.checklist.map((x) => x.task).join('\n') : defaultChecklist.join('\n');

  let opts = '<option value="">-- Pilih Karyawan Dari Database --</option>';
  karyawanList.forEach(k => {
    const isSel = (p.karyawanId && p.karyawanId === k.id) || (p.nama && p.nama.toLowerCase().trim() === (k.nama || '').toLowerCase().trim());
    opts += `<option value="${k.id}" data-nama="${escHtml(k.nama || '')}" data-posisi="${escHtml(k.posisi || '')}" data-dept="${escHtml(k.departemen || '')}" ${isSel ? 'selected' : ''}>${escHtml(k.nama)} — ${escHtml(k.posisi || '-')} (${escHtml(k.departemen || '-')})</option>`;
  });

  openModal(
    `<div class="modal-title">${id ? 'Edit' : 'Tambah'} Offboarding</div>
    <div style="max-height:78vh;overflow-y:auto;padding-right:6px">
      <div class="form-group mb-8">
        <label>Pilih Karyawan dari Database *</label>
        <select class="form-control" id="ofKaryawanSelect" onchange="window.onSelectKaryawanOffboarding()">
          ${opts}
        </select>
      </div>

      <div class="grid-2 mb-8">
        <div class="form-group"><label>Nama Karyawan *</label><input class="form-control" id="ofNama" value="${escHtml(p.nama || '')}" placeholder="Otomatis dari pilihan karyawan..."></div>
        <div class="form-group"><label>Tanggal Keluar</label><input class="form-control" type="date" id="ofTanggal" value="${p.tanggalKeluar || todayStr()}"></div>
      </div>

      <div class="grid-2 mb-8">
        <div class="form-group"><label>Posisi (Otomatis)</label><input class="form-control" id="ofPosisi" value="${escHtml(p.posisi || '')}" readonly style="background:#f0f0f0"></div>
        <div class="form-group"><label>Departemen (Otomatis)</label><input class="form-control" id="ofDepartemen" value="${escHtml(p.departemen || '')}" readonly style="background:#f0f0f0"></div>
      </div>

      <div class="form-group mb-8"><label>Alasan</label><input class="form-control" id="ofAlasan" value="${escHtml(p.alasan || '')}" placeholder="Cth: Resign, Habis Kontrak, dll"></div>

      <div class="form-group mb-12"><label>Daftar Tugas Checklist (1 baris = 1 item tugas)</label><textarea class="form-control" id="ofChecklist" rows="5">${escHtml(checklist)}</textarea></div>
    </div>

    <button class="btn btn-primary mt-8" style="width:100%" onclick="simpanOffboarding('${id || ''}')">💾 Simpan Offboarding</button>`
  );
}

window.onSelectKaryawanOffboarding = function() {
  const sel = document.getElementById('ofKaryawanSelect');
  if (!sel) return;
  const opt = sel.options[sel.selectedIndex];
  if (!opt || !sel.value) return;

  const nama = opt.dataset.nama || '';
  const posisi = opt.dataset.posisi || '';
  const dept = opt.dataset.dept || '';

  const elNama = document.getElementById('ofNama');
  const elPosisi = document.getElementById('ofPosisi');
  const elDept = document.getElementById('ofDepartemen');

  if (elNama) elNama.value = nama;
  if (elPosisi) elPosisi.value = posisi;
  if (elDept) elDept.value = dept;
};

async function simpanOffboarding(id) {
  const sel = document.getElementById('ofKaryawanSelect');
  const opt = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;

  const data = {
    nama: document.getElementById('ofNama').value.trim(),
    posisi: document.getElementById('ofPosisi')?.value.trim() || opt?.dataset?.posisi || '',
    departemen: document.getElementById('ofDepartemen')?.value.trim() || opt?.dataset?.dept || '',
    karyawanId: sel?.value || '',
    tanggalKeluar: document.getElementById('ofTanggal').value,
    alasan: document.getElementById('ofAlasan').value.trim(),
    checklist: parseChecklistText(document.getElementById('ofChecklist').value),
    updatedAt: new Date().toISOString(),
  };
  if (!data.nama) return toast('Pilih atau isi nama karyawan', 'warning');
  if (id) {
    const old = (await db.collection('hrd_offboarding').doc(id).get()).data() || {};
    const oldMap = {};
    (old.checklist || []).forEach((x) => (oldMap[(x.task || '').trim().toLowerCase()] = !!x.done));
    data.checklist = data.checklist.map((x) => ({ ...x, done: oldMap[(x.task || '').trim().toLowerCase()] || false }));
    await db.collection('hrd_offboarding').doc(id).update(data);
  } else {
    await db.collection('hrd_offboarding').add({ ...data, createdAt: new Date().toISOString() });
  }
  closeModalDirect();
  toast('Data offboarding disimpan', 'success');
  renderOffboarding();
}

async function renderJobdeskMgmt() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  main.innerHTML = `<div class="page-title"><span>${renderBackButton()}📋 Kelola Jobdesk</span><button class="btn btn-primary btn-sm" onclick="modalJobdesk()">+ Tambah</button></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Nama</th><th>Posisi</th><th>Departemen</th><th>Detail</th><th>Aksi</th></tr></thead><tbody id="tblJobdesk"></tbody></table></div></div>`;

  // Real-time listener for jobdesk management
  const unsub = db.collection('hrd_jobdesk').onSnapshot(async (snap) => {
      const [karyawanSnap, usersSnap] = await Promise.all([
        db.collection('hrd_karyawan').get(),
        db.collection('hrd_users').get(),
      ]);

      const karyawanById = {};
      const karyawanByName = {};
      const linkedKaryawanByUserId = {};
      karyawanSnap.forEach((d) => {
        const data = d.data() || {};
        karyawanById[d.id] = data;
        const namaKey = (data.nama || '').toLowerCase().trim();
        if (namaKey && !karyawanByName[namaKey]) karyawanByName[namaKey] = data;
      });
      usersSnap.forEach((d) => {
        const data = d.data() || {};
        if (data.linkedKaryawan) linkedKaryawanByUserId[d.id] = data.linkedKaryawan;
      });

      let items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));

      // Sort in memory (safest for docs missing updatedAt)
      items.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));

      let h = '';
      items.forEach((p) => {
        const linkedKaryawanId = p.karyawanId || linkedKaryawanByUserId[p.userId] || p.userId;
        const karyawan = karyawanById[linkedKaryawanId] || karyawanByName[(p.nama || '').toLowerCase().trim()] || {};
        const nama = p.nama || karyawan.nama || '-';
        const posisi = p.posisi || karyawan.posisi || '-';
        const departemen = p.departemen || karyawan.departemen || '-';
        const detail =
          p.rincian ||
          p.jobdesk ||
          p.deskripsi ||
          [p.tanggungJawab, p.kualifikasi, p.kpi]
            .flat()
            .filter(Boolean)
            .join(' • ');

        h += `<tr>
            <td class="fw-700">${escHtml(nama)}</td>
            <td>${escHtml(posisi)}</td>
            <td>${escHtml(departemen)}</td>
            <td><div class="text-xs" style="max-width:300px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${escHtml(detail || '-')}</div></td>
            <td>
                <div class="flex gap-4">
                    <button class="btn btn-xs btn-info" onclick="viewJobdesk('${p.id}')">👁️</button>
                    <button class="btn btn-xs btn-warning" onclick="modalJobdesk('${p.id}')">✏️</button>
                    <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_jobdesk','${p.id}','jobdesk')">🗑️</button>
                </div>
            </td>
        </tr>`;
      });
      const tbody = document.getElementById('tblJobdesk');
      if (tbody) tbody.innerHTML = h || '<tr><td colspan="5" class="text-center">Belum ada data</td></tr>';
  });

  if (typeof unsubscribers !== 'undefined') unsubscribers.push(unsub);
}

async function viewJobdesk(id) {
    try {
        const doc = await db.collection('hrd_jobdesk').doc(id).get();
        if (!doc.exists) return toast("Data tidak ditemukan", "warning");
        const p = doc.data();

        openModal(`
            <div class="modal-title">👁️ Detail Jobdesk</div>
            <div style="background:#f8f9ff; padding:15px; border-radius:10px; border-left:4px solid var(--primary); margin-bottom:16px">
                <div class="fw-700" style="font-size:1.1rem">${escHtml(p.nama)}</div>
                <div class="text-sm color-gray">${escHtml(p.posisi)} — ${escHtml(p.departemen)}</div>
            </div>
            <div class="mb-16">
                <div class="fw-700 mb-8">📝 Rincian Pekerjaan</div>
                <div class="text-sm" style="white-space:pre-wrap; line-height:1.8; background:#fff; border:1px solid var(--border); padding:12px; border-radius:8px">
                    ${escHtml(p.rincian || p.jobdesk || p.deskripsi || "-")}
                </div>
            </div>
            ${p.tanggungJawab ? `<div class="mb-16"><div class="fw-700 mb-4">✅ Tanggung Jawab</div><div class="text-sm" style="white-space:pre-wrap">${escHtml(p.tanggungJawab)}</div></div>` : ""}
            ${p.kpi ? `<div class="mb-16"><div class="fw-700 mb-4">📈 KPI / Target</div><div class="text-sm" style="white-space:pre-wrap">${escHtml(p.kpi)}</div></div>` : ""}
            <div class="text-xs color-gray text-right">Terakhir diupdate: ${formatDateTime(p.updatedAt || p.createdAt)}</div>
        `, true);
    } catch (e) {
        toast("Gagal memuat detail", "error");
    }
}

async function modalJobdesk(id) {
  if (!id) return showJobdeskForm(null, {});

  try {
    const doc = await db.collection('hrd_jobdesk').doc(id).get();
    if (!doc.exists) return toast('Data jobdesk tidak ditemukan', 'warning');
    const p = { id: doc.id, ...doc.data() };

    // Resolve employee details (nama, posisi, departemen) if missing on jobdesk doc
    let karyawanData = {};
    if (p.karyawanId) {
      const kDoc = await db.collection('hrd_karyawan').doc(p.karyawanId).get();
      if (kDoc.exists) karyawanData = kDoc.data() || {};
    }
    if (!karyawanData.nama && p.userId) {
      const uDoc = await db.collection('hrd_users').doc(p.userId).get();
      if (uDoc.exists && uDoc.data().linkedKaryawan) {
        const kDoc = await db.collection('hrd_karyawan').doc(uDoc.data().linkedKaryawan).get();
        if (kDoc.exists) karyawanData = kDoc.data() || {};
      }
      if (!karyawanData.nama) {
        const kDoc = await db.collection('hrd_karyawan').doc(p.userId).get();
        if (kDoc.exists) karyawanData = kDoc.data() || {};
      }
    }
    if (!karyawanData.nama && p.nama) {
      const kSnap = await db.collection('hrd_karyawan').where('nama', '==', p.nama).limit(1).get();
      if (!kSnap.empty) karyawanData = kSnap.docs[0].data() || {};
    }

    if (!p.nama) p.nama = karyawanData.nama || '';
    if (!p.posisi) p.posisi = karyawanData.posisi || '';
    if (!p.departemen) p.departemen = karyawanData.departemen || '';

    showJobdeskForm(id, p);
  } catch (e) {
    console.error('modalJobdesk err:', e);
    toast('Gagal memuat jobdesk', 'error');
  }
}

function showJobdeskForm(id, p) {
  const rincianText = p.rincian || p.jobdesk || p.deskripsi || '';
  const tjText = Array.isArray(p.tanggungJawab) ? p.tanggungJawab.join('\n') : (p.tanggungJawab || '');
  const kpiText = Array.isArray(p.kpi) ? p.kpi.join('\n') : (p.kpi || '');

  openModal(
    `<div class="modal-title">${id ? 'Edit' : 'Tambah'} Jobdesk</div>
    <div style="max-height:78vh;overflow-y:auto;padding-right:6px">
      <div class="grid-2 mb-8">
        <div class="form-group"><label>Nama Karyawan *</label><input class="form-control" id="jdNama" value="${escHtml(p.nama || '')}"></div>
        <div class="form-group"><label>User ID</label><input class="form-control" id="jdUserId" value="${escHtml(p.userId || '')}" placeholder="opsional"></div>
      </div>
      <div class="grid-2 mb-8">
        <div class="form-group"><label>Posisi</label><input class="form-control" id="jdPosisi" value="${escHtml(p.posisi || '')}"></div>
        <div class="form-group"><label>Departemen</label><input class="form-control" id="jdDepartemen" value="${escHtml(p.departemen || '')}"></div>
      </div>

      <div class="form-group mb-8">
        <label>📝 Rincian Pekerjaan</label>
        <textarea class="form-control" id="jdRincian" rows="4" placeholder="Deskripsi ringkas rincian pekerjaan...">${escHtml(rincianText)}</textarea>
      </div>

      <div class="form-group mb-8">
        <label>✅ Tanggung Jawab</label>
        <textarea class="form-control" id="jdTanggungJawab" rows="5" placeholder="Tuliskan daftar tanggung jawab (1. ..., 2. ...)...">${escHtml(tjText)}</textarea>
      </div>

      <div class="form-group mb-12">
        <label>📈 KPI / Target</label>
        <textarea class="form-control" id="jdKpi" rows="4" placeholder="Tuliskan target KPI (- target A, - target B...)...">${escHtml(kpiText)}</textarea>
      </div>
    </div>

    <button class="btn btn-primary mt-8" style="width:100%" onclick="simpanJobdesk('${id || ''}')">💾 Simpan Jobdesk</button>`
  );
}

async function simpanJobdesk(id) {
  const data = {
    nama: document.getElementById('jdNama').value.trim(),
    userId: document.getElementById('jdUserId').value.trim(),
    posisi: document.getElementById('jdPosisi').value.trim(),
    departemen: document.getElementById('jdDepartemen').value.trim(),
    rincian: document.getElementById('jdRincian').value.trim(),
    tanggungJawab: document.getElementById('jdTanggungJawab').value.trim(),
    kpi: document.getElementById('jdKpi').value.trim(),
    updatedAt: new Date().toISOString(),
  };
  if (!data.nama) return toast('Nama wajib diisi', 'warning');
  let resolvedKaryawanId = '';
  try {
    if (data.userId) {
      const userDoc = await db.collection('hrd_users').doc(data.userId).get();
      if (userDoc.exists) resolvedKaryawanId = userDoc.data().linkedKaryawan || '';
    }
    if (!resolvedKaryawanId && data.userId) {
      const karyawanById = await db.collection('hrd_karyawan').doc(data.userId).get();
      if (karyawanById.exists) resolvedKaryawanId = karyawanById.id;
    }
    if (!resolvedKaryawanId && data.nama) {
      const karyawanByName = await db
        .collection('hrd_karyawan')
        .where('nama', '==', data.nama)
        .limit(1)
        .get();
      if (!karyawanByName.empty) {
        resolvedKaryawanId = karyawanByName.docs[0].id;
        const karyawanData = karyawanByName.docs[0].data() || {};
        if (!data.posisi) data.posisi = karyawanData.posisi || '';
        if (!data.departemen) data.departemen = karyawanData.departemen || '';
      }
    }
  } catch (e) {
    console.warn('Gagal resolve relasi jobdesk:', e);
  }

  if (resolvedKaryawanId) data.karyawanId = resolvedKaryawanId;
  if (id) await db.collection('hrd_jobdesk').doc(id).update(data);
  else await db.collection('hrd_jobdesk').add({ ...data, createdAt: new Date().toISOString() });
  closeModalDirect();
  toast('Jobdesk disimpan', 'success');
  renderJobdeskMgmt();
}

async function renderLowongan() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  main.innerHTML = `<div class="page-title"><span>${renderBackButton()}📝 Lowongan</span><button class="btn btn-primary btn-sm" onclick="modalLowongan()">+ Tambah</button></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Posisi</th><th>Departemen</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="tblLowongan"></tbody></table></div></div>`;
  const snap = await db.collection('hrd_lowongan').orderBy('createdAt', 'desc').get();
  let h = '';
  snap.forEach((d) => {
    const p = d.data();
    h += `<tr><td class="fw-700">${escHtml(p.posisi || '-')}</td><td>${escHtml(p.departemen || '-')}</td><td><span class="badge ${p.status === 'open' ? 'badge-success' : 'badge-secondary'}">${escHtml(p.status || 'open')}</span></td><td><button class="btn btn-xs btn-info" onclick="modalLowongan('${d.id}')">✏️</button> <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_lowongan','${d.id}','lowongan')">🗑️</button></td></tr>`;
  });
  document.getElementById('tblLowongan').innerHTML = h || '<tr><td colspan="4" class="text-center">Belum ada lowongan</td></tr>';
}

function modalLowongan(id) {
  if (id) db.collection('hrd_lowongan').doc(id).get().then((d) => showLowonganForm(id, d.data() || {}));
  else showLowonganForm(null, {});
}

function showLowonganForm(id, p) {
  openModal(
    `<div class="modal-title">${id ? 'Edit' : 'Tambah'} Lowongan</div>
    <div class="grid-2">
      <div class="form-group"><label>Posisi</label><input class="form-control" id="lwPosisi" value="${escHtml(p.posisi || '')}"></div>
      <div class="form-group"><label>Departemen</label><input class="form-control" id="lwDept" value="${escHtml(p.departemen || '')}"></div>
    </div>
    <div class="form-group"><label>Deskripsi</label><textarea class="form-control" id="lwDesc" rows="5">${escHtml(p.deskripsi || '')}</textarea></div>
    <div class="form-group"><label>Status</label><select class="form-control" id="lwStatus"><option value="open" ${p.status === 'open' ? 'selected' : ''}>Open</option><option value="closed" ${p.status === 'closed' ? 'selected' : ''}>Closed</option></select></div>
    <button class="btn btn-primary" style="width:100%" onclick="simpanLowongan('${id || ''}')">💾 Simpan</button>`
  );
}

async function simpanLowongan(id) {
  const data = {
    posisi: document.getElementById('lwPosisi').value.trim(),
    departemen: document.getElementById('lwDept').value.trim(),
    deskripsi: document.getElementById('lwDesc').value.trim(),
    status: document.getElementById('lwStatus').value,
    updatedAt: new Date().toISOString(),
  };
  if (!data.posisi) return toast('Posisi wajib diisi', 'warning');
  if (id) await db.collection('hrd_lowongan').doc(id).update(data);
  else await db.collection('hrd_lowongan').add({ ...data, createdAt: new Date().toISOString() });
  closeModalDirect();
  toast('Lowongan disimpan', 'success');
  renderLowongan();
}

async function renderPipeline() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  const stages = ['applied', 'disc', 'psychology', 'health', 'interview', 'offering', 'hired', 'rejected'];
  const stageLabels = {
    applied: '1. APPLIED / FORM PELAMAR',
    disc: '2. TEST DISC',
    psychology: '3. TEST PSIKOLOGI',
    health: '4. TEST KESEHATAN',
    interview: '5. INTERVIEW',
    offering: '6. OFFERING',
    hired: '7. HIRED',
    rejected: '8. REJECTED / TIDAK LOLOS'
  };
  main.innerHTML = `<div class="page-title">
    <span>${renderBackButton()}🔄 Pipeline Kanban Rekrutmen</span>
    <div class="flex gap-8" style="flex-wrap:wrap">
      <button class="btn btn-outline btn-sm" onclick="copyLinkPelamar()">📋 Copy Link Form Pelamar</button>
      <button class="btn btn-outline btn-sm" onclick="copyLinkDISC()">🧠 Copy Link Tes DISC</button>
      <button class="btn btn-outline btn-sm" onclick="copyLinkPsychology()">🧩 Copy Link Tes Psikologi</button>
      <button class="btn btn-outline btn-sm" onclick="copyLinkTestKesehatan()">🏥 Copy Link Test Kesehatan</button>
      <button class="btn btn-primary btn-sm" onclick="modalKandidat()">+ Tambah Kandidat</button>
    </div>
  </div>
  <div id="pipelineWrap" style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))"></div>`;
  const snap = await db.collection('hrd_kandidat').get();
  const data = {};
  stages.forEach((s) => (data[s] = []));
  snap.forEach((d) => {
    const p = { id: d.id, ...d.data() };
    const st = stages.includes(p.stage) ? p.stage : 'applied';
    data[st].push(p);
  });
  let h = '';
  stages.forEach((st) => {
    const label = stageLabels[st] || st.toUpperCase();
    h += `<div class="card"><div class="card-title" style="font-size:.82rem">${label} (${data[st].length})</div>`;
    if (!data[st].length) h += '<p class="text-xs color-gray mt-8">Kosong</p>';
    data[st].forEach((p) => {
      const discTag = p.discProfile ? `<div class="text-xs color-primary fw-700 mt-4">🧠 DISC: ${escHtml(p.discProfile)}</div>` : '';
      const psychTag = p.psychologyScore !== undefined ? `<div class="text-xs fw-700 mt-2" style="color:#6a1b9a">🧩 Psikotes: ${p.psychologyScore} Poin</div>` : '';
      const healthTag = p.kesehatanStatus ? `<div class="text-xs mt-2">🏥 Health: ${getStatusBadgeKesehatan(p.kesehatanStatus)}</div>` : '';
      h += `<div style="padding:10px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px;background:#fff">
        <div class="flex justify-between items-start gap-4 mb-4">
          <div>
            <div class="fw-700" style="font-size:.88rem;line-height:1.2">${escHtml(p.nama || '-')}</div>
            <div class="text-xs color-gray">${escHtml(p.posisi || '-')}</div>
          </div>
          <div class="flex gap-2" style="flex-shrink:0;opacity:0.6">
            <button style="background:none;border:none;padding:2px;font-size:11px;cursor:pointer;line-height:1" onclick="modalKandidat('${p.id}')" title="Edit Kandidat">✏️</button>
            <button style="background:none;border:none;padding:2px;font-size:11px;cursor:pointer;line-height:1" onclick="hapusDoc('hrd_kandidat','${p.id}','pipeline')" title="Hapus Kandidat">🗑️</button>
          </div>
        </div>
        ${discTag}
        ${psychTag}
        ${healthTag}
        <select class="form-control mt-8 text-xs" onchange="updateKandidatStage('${p.id}', this.value)">
          ${stages.map((s) => `<option value="${s}" ${s === st ? 'selected' : ''}>${stageLabels[s] || s.toUpperCase()}</option>`).join('')}
        </select>
      </div>`;
    });
    h += '</div>';
  });
  document.getElementById('pipelineWrap').innerHTML = h;
}

async function updateKandidatStage(id, stage) {
  await db.collection('hrd_kandidat').doc(id).update({ stage, updatedAt: new Date().toISOString() });
  toast('Stage kandidat diperbarui', 'success');
  renderPipeline();
}

async function renderKandidat() {
  const main = document.getElementById('mainContent');
  if (!main) return;
  const stageLabels = {
    applied: '1. APPLIED / FORM PELAMAR',
    disc: '2. TEST DISC',
    psychology: '3. TEST PSIKOLOGI',
    health: '4. TEST KESEHATAN',
    interview: '5. INTERVIEW',
    offering: '6. OFFERING',
    hired: '7. HIRED',
    rejected: '8. REJECTED / TIDAK LOLOS'
  };
  main.innerHTML = `<div class="page-title">
    <span>${renderBackButton()}🧑‍💼 Kandidat</span>
    <div class="flex gap-8" style="flex-wrap:wrap">
      <button class="btn btn-outline btn-sm" onclick="copyLinkPelamar()">📋 Copy Link Form Pelamar</button>
      <button class="btn btn-outline btn-sm" onclick="copyLinkDISC()">🧠 Copy Link Tes DISC</button>
      <button class="btn btn-outline btn-sm" onclick="copyLinkPsychology()">🧩 Copy Link Tes Psikologi</button>
      <button class="btn btn-outline btn-sm" onclick="copyLinkTestKesehatan()">🏥 Copy Link Test Kesehatan</button>
      <button class="btn btn-primary btn-sm" onclick="modalKandidat()">+ Tambah</button>
    </div>
  </div>
  <div class="card"><div class="table-wrap"><table><thead><tr><th>Nama</th><th>Posisi</th><th>Kontak</th><th>Stage Pipeline</th><th>Hasil Tes (DISC / Psikologi / Kesehatan)</th><th>Aksi</th></tr></thead><tbody id="tblKandidat"></tbody></table></div></div>`;

  const [kSnap, pSnap] = await Promise.all([
    db.collection('hrd_kandidat').get(),
    db.collection('hrd_pelamar').get()
  ]);

  const kandidatMap = {};
  const kandidatDocs = [];
  kSnap.forEach((d) => {
    const k = { id: d.id, ...d.data() };
    kandidatDocs.push(k);
    if (k.nama) kandidatMap[k.nama.toLowerCase().trim()] = k;
    if (k.pelamarId) kandidatMap[k.pelamarId] = k;
  });

  pSnap.forEach((d) => {
    const p = { id: d.id, ...d.data() };
    const pNamaLow = (p.nama || "").toLowerCase().trim();
    if (pNamaLow && !kandidatMap[pNamaLow] && !kandidatMap[p.id]) {
      let stage = 'applied';
      if (p.discProfile || p.discStatus === 'Selesai') stage = 'disc';
      if (p.psychologyScore !== undefined || p.psychologyStatus === 'Selesai') stage = 'psychology';
      if (p.kesehatanStatus) stage = 'health';

      kandidatDocs.push({
        id: 'pelamar_' + p.id,
        pelamarId: p.id,
        nama: p.nama,
        posisi: p.posisi || '-',
        kontak: p.telepon || p.email || '-',
        stage: stage,
        discProfile: p.discProfile || '',
        psychologyScore: p.psychologyScore,
        kesehatanStatus: p.kesehatanStatus || '',
        createdAt: p.createdAt || new Date().toISOString()
      });
    } else {
      const existing = kandidatMap[p.id] || kandidatMap[pNamaLow];
      if (existing) {
        if (!existing.discProfile && p.discProfile) existing.discProfile = p.discProfile;
        if (!existing.kesehatanStatus && p.kesehatanStatus) existing.kesehatanStatus = p.kesehatanStatus;
        if (existing.psychologyScore === undefined && p.psychologyScore !== undefined) existing.psychologyScore = p.psychologyScore;
      }
    }
  });

  kandidatDocs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  let h = '';
  kandidatDocs.forEach((p) => {
    const discInfo = p.discProfile ? `<span class="badge badge-info">🧠 ${escHtml(p.discProfile)}</span> ` : '';
    const psychInfo = p.psychologyScore !== undefined ? `<span class="badge" style="background:#f3e5f5;color:#6a1b9a">🧩 ${p.psychologyScore} Poin</span> ` : '';
    const healthInfo = p.kesehatanStatus ? getStatusBadgeKesehatan(p.kesehatanStatus) : '';
    const stageName = stageLabels[p.stage] || (p.stage || 'applied').toUpperCase();
    const badgeClass = p.stage === 'rejected' ? 'badge-danger' : (p.stage === 'hired' ? 'badge-success' : 'badge-primary');

    const editAction = p.pelamarId && p.id.startsWith('pelamar_')
      ? `<button class="btn btn-xs btn-info" onclick="modalEditPelamar('${p.pelamarId}')">✏️ Edit Pelamar</button>`
      : `<button class="btn btn-xs btn-info" onclick="modalKandidat('${p.id}')">✏️ Edit</button>`;

    const deleteAction = p.id.startsWith('pelamar_') ? '' : `<button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_kandidat','${p.id}','kandidat')">🗑️ Hapus</button>`;

    h += `<tr>
      <td class="fw-700">${escHtml(p.nama || '-')}</td>
      <td>${escHtml(p.posisi || '-')}</td>
      <td>${escHtml(p.kontak || p.email || '-')}</td>
      <td><span class="badge ${badgeClass}">${escHtml(stageName)}</span></td>
      <td>${discInfo}${psychInfo}${healthInfo || '<span class="text-xs color-gray">-</span>'}</td>
      <td>
        ${editAction}
        ${deleteAction}
      </td>
    </tr>`;
  });
  document.getElementById('tblKandidat').innerHTML = h || '<tr><td colspan="6" class="text-center">Belum ada kandidat</td></tr>';
}


function modalKandidat(id) {
  if (id) db.collection('hrd_kandidat').doc(id).get().then((d) => showKandidatForm(id, d.data() || {}));
  else showKandidatForm(null, {});
}

function showKandidatForm(id, p) {
  openModal(
    `<div class="modal-title">${id ? 'Edit' : 'Tambah'} Data Kandidat</div>
    <div class="form-group"><label>Nama Kandidat *</label><input class="form-control" id="kdNama" value="${escHtml(p.nama || '')}"></div>
    <div class="grid-2">
      <div class="form-group"><label>Posisi</label><input class="form-control" id="kdPosisi" value="${escHtml(p.posisi || '')}"></div>
      <div class="form-group"><label>Kontak/Email</label><input class="form-control" id="kdKontak" value="${escHtml(p.kontak || p.email || '')}"></div>
    </div>
    <div class="form-group"><label>Stage Pipeline</label><select class="form-control" id="kdStage">
      <option value="applied" ${p.stage === 'applied' ? 'selected' : ''}>1. APPLIED / FORM PELAMAR</option>
      <option value="disc" ${p.stage === 'disc' ? 'selected' : ''}>2. TEST DISC</option>
      <option value="psychology" ${p.stage === 'psychology' ? 'selected' : ''}>3. TEST PSIKOLOGI</option>
      <option value="health" ${p.stage === 'health' ? 'selected' : ''}>4. TEST KESEHATAN</option>
      <option value="interview" ${p.stage === 'interview' ? 'selected' : ''}>5. INTERVIEW</option>
      <option value="offering" ${p.stage === 'offering' ? 'selected' : ''}>6. OFFERING</option>
      <option value="hired" ${p.stage === 'hired' ? 'selected' : ''}>7. HIRED</option>
      <option value="rejected" ${p.stage === 'rejected' ? 'selected' : ''}>8. REJECTED / TIDAK LOLOS</option>
    </select></div>
    <div class="grid-3">
      <div class="form-group"><label>Profil DISC</label><input class="form-control" id="kdDisc" value="${escHtml(p.discProfile || '')}" placeholder="Cth: ADVISOR"></div>
      <div class="form-group"><label>Skor Psikotes</label><input type="number" class="form-control" id="kdPsych" value="${p.psychologyScore !== undefined ? p.psychologyScore : ''}" placeholder="Cth: 74"></div>
      <div class="form-group"><label>Status Kesehatan</label><select class="form-control" id="kdHealth">
        <option value="">- Belum Tes -</option>
        <option value="sehat" ${p.kesehatanStatus === 'sehat' ? 'selected' : ''}>Sehat / Memenuhi</option>
        <option value="perlu_pemeriksaan" ${p.kesehatanStatus === 'perlu_pemeriksaan' ? 'selected' : ''}>Perlu Pemeriksaan Lanjut</option>
        <option value="tidak_sehat" ${p.kesehatanStatus === 'tidak_sehat' ? 'selected' : ''}>Tidak Sehat</option>
      </select></div>
    </div>
    <div class="form-group"><label>Catatan Admin (Opsional)</label><textarea class="form-control" id="kdCatatan" rows="2" placeholder="Catatan evaluasi kandidat...">${escHtml(p.catatan || '')}</textarea></div>
    <button class="btn btn-primary mt-8" style="width:100%" onclick="simpanKandidat('${id || ''}')">💾 Simpan Data Kandidat</button>`
  );
}

async function simpanKandidat(id) {
  const nama = document.getElementById('kdNama').value.trim();
  if (!nama) return toast('Nama kandidat wajib diisi', 'warning');

  const psychVal = document.getElementById('kdPsych')?.value;
  const data = {
    nama: nama,
    posisi: document.getElementById('kdPosisi').value.trim(),
    kontak: document.getElementById('kdKontak').value.trim(),
    stage: document.getElementById('kdStage').value,
    discProfile: document.getElementById('kdDisc')?.value.trim() || '',
    kesehatanStatus: document.getElementById('kdHealth')?.value || '',
    catatan: document.getElementById('kdCatatan')?.value.trim() || '',
    updatedAt: new Date().toISOString(),
  };

  if (psychVal !== undefined && psychVal !== '') {
    data.psychologyScore = Number(psychVal);
  }

  if (id) await db.collection('hrd_kandidat').doc(id).update(data);
  else await db.collection('hrd_kandidat').add({ ...data, createdAt: new Date().toISOString() });
  closeModalDirect();
  toast('Data kandidat berhasil disimpan', 'success');

  if (document.getElementById('pipelineWrap')) {
    renderPipeline();
  } else {
    renderKandidat();
  }
}

window.renderStrukturOrg = renderStrukturOrg;
window.renderJobdeskMgmt = renderJobdeskMgmt;
window.renderOnboarding = renderOnboarding;
window.renderOffboarding = renderOffboarding;
window.viewChecklistOnboarding = viewChecklistOnboarding;
window.toggleChecklistItemOnboarding = toggleChecklistItemOnboarding;
window.onSelectKaryawanOnboarding = onSelectKaryawanOnboarding;
window.viewChecklistOffboarding = viewChecklistOffboarding;
window.toggleChecklistItemOffboarding = toggleChecklistItemOffboarding;
window.onSelectKaryawanOffboarding = onSelectKaryawanOffboarding;
function onSelectKaryawanJobdesk() {}
window.onSelectKaryawanJobdesk = onSelectKaryawanJobdesk;
window.renderLowongan = renderLowongan;
window.renderPipeline = renderPipeline;
window.renderKandidat = renderKandidat;
window.modalOnboarding = modalOnboarding;
window.simpanOnboarding = simpanOnboarding;
window.modalOffboarding = modalOffboarding;
window.simpanOffboarding = simpanOffboarding;
window.modalJobdesk = modalJobdesk;
window.simpanJobdesk = simpanJobdesk;
window.modalLowongan = modalLowongan;
window.simpanLowongan = simpanLowongan;
window.modalKandidat = modalKandidat;
window.simpanKandidat = simpanKandidat;
window.updateKandidatStage = updateKandidatStage;

function lihatFotoKaryawan(url, nama, posisi) {
  openModal(
    `<div style="text-align:center">
      <img src="${url}" style="max-width:100%;max-height:60vh;border-radius:12px;object-fit:contain">
      <div style="margin-top:12px;font-weight:700;font-size:1rem">${escHtml(nama)}</div>
      <div style="margin-top:4px;font-size:.85rem;color:#666">${escHtml(posisi)}</div>
      <button class="btn btn-outline mt-16" onclick="closeModalDirect()">Tutup</button>
    </div>`
  );
}
window.lihatFotoKaryawan = lihatFotoKaryawan;

// == FORM DATA PELAMAR IJEF MANAGEMENT (REKRUTMEN) =====================

function copyLinkPelamar() {
  const url = window.location.origin + '/form-pelamar.html';
  navigator.clipboard.writeText(url).then(() => {
    toast('📋 Link Form Data Pelamar disalin: ' + url, 'success');
  }).catch(() => {
    prompt('Salin link Form Data Pelamar:', url);
  });
}

function copyLinkDISC() {
  const url = window.location.origin + '/disc-test.html';
  navigator.clipboard.writeText(url).then(() => {
    toast('🧠 Link Tes DISC (Calon Karyawan) disalin: ' + url, 'success');
  }).catch(() => {
    prompt('Salin link Tes DISC:', url);
  });
}

function copyLinkPsychology() {
  const url = window.location.origin + '/psychology-test.html';
  navigator.clipboard.writeText(url).then(() => {
    toast('🧩 Link Tes Psikologi disalin: ' + url, 'success');
  }).catch(() => {
    prompt('Salin link Tes Psikologi:', url);
  });
}

function copyLinkTestKesehatan() {
  const url = window.location.origin + '/test-kesehatan.html';
  navigator.clipboard.writeText(url).then(() => {
    toast('🏥 Link Test Kesehatan disalin: ' + url, 'success');
  }).catch(() => {
    prompt('Salin link Test Kesehatan:', url);
  });
}

async function renderFormPelamarMgmt() {
  const main = document.getElementById('mainContent');
  if (!main) return;

  const linkPelamarUrl = window.location.origin + '/form-pelamar.html';
  const linkDiscUrl = window.location.origin + '/disc-test.html';
  const linkPsychologyUrl = window.location.origin + '/psychology-test.html';
  const linkHealthUrl = window.location.origin + '/test-kesehatan.html';

  main.innerHTML = `
    <div class="page-title">
      <span>${renderBackButton()}📋 Form Data Pelamar IJEF</span>
      <div class="flex gap-8" style="flex-wrap:wrap">
        <button class="btn btn-outline btn-sm" onclick="copyLinkPelamar()">📋 Copy Link Form Pelamar</button>
        <button class="btn btn-outline btn-sm" onclick="window.open('${linkPelamarUrl}', '_blank')">↗️ Buka Form Pelamar</button>
        <button class="btn btn-outline btn-sm" onclick="copyLinkDISC()">🧠 Copy Link Tes DISC</button>
        <button class="btn btn-outline btn-sm" onclick="copyLinkPsychology()">🧩 Copy Link Tes Psikologi</button>
        <button class="btn btn-outline btn-sm" onclick="copyLinkTestKesehatan()">🏥 Copy Link Test Kesehatan</button>
      </div>
    </div>

    <div class="card mb-16" style="border-left:4px solid var(--primary);background:#f8f9ff">
      <div class="fw-700 color-primary mb-6">🔗 Link Rekrutmen Calon Karyawan Terintegrasi (4 Tahap):</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px" class="text-xs">
        <div>
          <b>1. Form Data Pelamar:</b><br>
          <code style="background:#fff;padding:3px 6px;border-radius:4px;border:1px solid #ccc;word-break:break-all">${linkPelamarUrl}</code>
        </div>
        <div>
          <b>2. Tes Kepribadian DISC:</b><br>
          <code style="background:#fff;padding:3px 6px;border-radius:4px;border:1px solid #ccc;word-break:break-all">${linkDiscUrl}</code>
        </div>
        <div>
          <b>3. Tes Psikologi IJEF:</b><br>
          <code style="background:#fff;padding:3px 6px;border-radius:4px;border:1px solid #ccc;word-break:break-all">${linkPsychologyUrl}</code>
        </div>
        <div>
          <b>4. Test Kesehatan Calon:</b><br>
          <code style="background:#fff;padding:3px 6px;border-radius:4px;border:1px solid #ccc;word-break:break-all">${linkHealthUrl}</code>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header mb-16" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div class="card-title">📋 Daftar Pelamar Kerja</div>
        <input class="form-control" id="searchPelamar" placeholder="🔍 Cari nama pelamar / posisi..." oninput="filterTblPelamar()" style="max-width:250px">
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tanggal Isi</th>
              <th>Nama Pelamar</th>
              <th>Posisi Dilamar</th>
              <th>No. HP / Email</th>
              <th>Status DISC</th>
              <th>Status Psikotes</th>
              <th>Status Kesehatan</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody id="tblPelamar">Loading...</tbody>
        </table>
      </div>
    </div>
  `;

  let kandidatMap = {};
  let discResultsMap = {};

  db.collection('hrd_disc_results').onSnapshot((discSnap) => {
    discResultsMap = {};
    discSnap.forEach(d => {
      const disc = { id: d.id, ...d.data() };
      const normN = (disc.nama || "").toLowerCase().replace(/\s+/g, " ").trim();
      if (normN) {
        if (!discResultsMap[normN] || (disc.createdAt || "").localeCompare(discResultsMap[normN].createdAt || "") > 0) {
          discResultsMap[normN] = disc;
        }
      }
    });
    if (window._rawPelamarSnap) {
      processPelamarData(window._rawPelamarSnap, kandidatMap, discResultsMap);
    }
  });

  db.collection('hrd_kandidat').onSnapshot((kSnap) => {
    kandidatMap = {};
    kSnap.forEach(d => {
      const k = d.data();
      if (k.nama) kandidatMap[k.nama.toLowerCase().trim()] = k;
      if (k.pelamarId) kandidatMap[k.pelamarId] = k;
    });
    if (window._rawPelamarSnap) {
      processPelamarData(window._rawPelamarSnap, kandidatMap, discResultsMap);
    }
  });

  const unsub = db.collection('hrd_pelamar').onSnapshot((snap) => {
    window._rawPelamarSnap = snap;
    processPelamarData(snap, kandidatMap, discResultsMap);
  });
  if (typeof unsubscribers !== 'undefined') unsubscribers.push(unsub);
}

function processPelamarData(snap, kandidatMap = {}, discResultsMap = {}) {
  window._allPelamarData = [];
  window._kandidatMap = kandidatMap;
  window._discResultsMap = discResultsMap;

  snap.forEach((d) => {
    const p = { id: d.id, ...d.data() };
    const pNamaLow = (p.nama || "").toLowerCase().trim();
    const kand = kandidatMap[p.id] || kandidatMap[pNamaLow] || {};
    const discRes = discResultsMap[pNamaLow] || {};

    if (!p.discProfile && kand.discProfile) {
      p.discProfile = kand.discProfile;
      p.discStatus = 'Selesai';
      p.discScore = kand.discScore;
    }
    if (!p.discProfile && discRes.profileName) {
      p.discProfile = discRes.profileName;
      p.discStatus = 'Selesai';
      p.discPattern = discRes.pattern;
      p.discScore = discRes.kpiScore;
    }
    if (!p.kesehatanStatus && kand.kesehatanStatus) {
      p.kesehatanStatus = kand.kesehatanStatus;
    }
    if (p.psychologyScore === undefined && kand.psychologyScore !== undefined) {
      p.psychologyScore = kand.psychologyScore;
      p.psychologyStatus = 'Selesai';
    }

    window._allPelamarData.push(p);
  });

  window._allPelamarData.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  filterTblPelamar();
}

function filterTblPelamar() {
  const q = (document.getElementById('searchPelamar')?.value || '').toLowerCase().trim();
  const list = window._allPelamarData || [];
  const filtered = list.filter(p => {
    if (!q) return true;
    return (p.nama || '').toLowerCase().includes(q) ||
           (p.posisi || '').toLowerCase().includes(q) ||
           (p.telepon || '').toLowerCase().includes(q) ||
           (p.email || '').toLowerCase().includes(q);
  });

  const tbody = document.getElementById('tblPelamar');
  if (!tbody) return;

  let h = '';
  if (!filtered.length) {
    h = '<tr><td colspan="8" class="text-center color-gray">Belum ada data pelamar. Bagikan link Form Pelamar kepada calon karyawan.</td></tr>';
  } else {
    filtered.forEach(p => {
      const isDiscDone = p.discStatus === 'Selesai' || p.discProfile;
      const discBadge = isDiscDone
        ? `<span class="badge badge-success">✓ Selesai (${escHtml(p.discProfile || 'Done')})</span>`
        : `<span class="badge badge-warning">Belum Tes</span>`;

      const isPsychologyDone = p.psychologyStatus === 'Selesai' || p.psychologyScore !== undefined;
      const psychologyBadge = isPsychologyDone
        ? `<span class="badge" style="background:#f3e5f5;color:#6a1b9a">✓ Selesai (${p.psychologyScore || 0} Poin)</span>`
        : `<span class="badge badge-warning">Belum Tes</span>`;

      const healthBadge = p.kesehatanStatus
        ? getStatusBadgeKesehatan(p.kesehatanStatus)
        : `<span class="badge badge-warning">Belum Tes</span>`;

      h += `<tr>
        <td class="text-xs color-gray">${formatDate(p.createdAt)}</td>
        <td class="fw-700">${escHtml(p.nama)}</td>
        <td><span class="badge badge-info">${escHtml(p.posisi || '-')}</span></td>
        <td class="text-xs">${escHtml(p.telepon || '-')}<br>${escHtml(p.email || '-')}</td>
        <td>${discBadge}</td>
        <td>${psychologyBadge}</td>
        <td>${healthBadge}</td>
        <td>
          <div class="flex gap-4">
            <button class="btn btn-xs btn-info" onclick="modalDetailPelamar('${p.id}')">👁️ Detail</button>
            <button class="btn btn-xs btn-warning" onclick="modalEditPelamar('${p.id}')">✏️ Edit</button>
            <button class="btn btn-xs btn-primary" onclick="cetakFormPelamar('${p.id}')">🖨️ Cetak</button>
            <button class="btn btn-xs btn-danger" onclick="hapusDoc('hrd_pelamar','${p.id}','form-pelamar-mgmt')">🗑️</button>
          </div>
        </td>
      </tr>`;
    });
  }
  tbody.innerHTML = h;
}

async function modalDetailPelamar(id) {
  const doc = await db.collection('hrd_pelamar').doc(id).get();
  if (!doc.exists) return toast('Data tidak ditemukan', 'warning');
  const p = doc.data();

  // Fetch detailed psychology test result
  let psychDoc = null;
  try {
    let pSnap = await db.collection('hrd_psychology_results').where('pelamarId', '==', id).get();
    if (pSnap.empty && p.nama) {
      pSnap = await db.collection('hrd_psychology_results').where('nama', '==', p.nama).get();
    }
    if (!pSnap.empty) psychDoc = pSnap.docs[0].data();
  } catch (e) { console.warn('Fetch psych result err:', e); }

  const renderArrayTable = (arr, headers, keys) => {
    if (!arr || !arr.length) return '<p class="text-xs color-gray">- Tidak ada data -</p>';
    let ths = headers.map(h => `<th>${h}</th>`).join('');
    let trs = arr.map(item => {
      let tds = keys.map(k => `<td>${escHtml(item[k] || '-')}</td>`).join('');
      return `<tr>${tds}</tr>`;
    }).join('');
    return `<div class="table-wrap"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
  };

  openModal(`
    <div class="modal-title">📋 Form Isian Data Pelamar IJEF — ${escHtml(p.nama)}</div>
    <div style="max-height:80vh;overflow-y:auto;padding-right:8px">

      <!-- Status Bar -->
      <div style="background:#f8f9ff;border-radius:10px;padding:12px 16px;border:1px solid #d0d9ff;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div>
          <div class="fw-700 color-primary" style="font-size:1.1rem">${escHtml(p.nama)}</div>
          <div class="text-xs color-gray">Posisi: <b>${escHtml(p.posisi)}</b> | Tgl Isi: ${formatDateTime(p.createdAt)}</div>
        </div>
        <div class="flex gap-4" style="flex-wrap:wrap">
          <span class="badge ${p.discProfile ? 'badge-success' : 'badge-warning'}" style="font-size:.78rem;padding:5px 10px">
            🧠 DISC: ${p.discProfile ? escHtml(p.discProfile) + ' (' + escHtml(p.discPattern || '') + ')' : 'Belum Tes'}
          </span>
          <span class="badge" style="font-size:.78rem;padding:5px 10px;background:${(p.psychologyScore !== undefined || psychDoc) ? '#f3e5f5' : '#fff3e0'};color:${(p.psychologyScore !== undefined || psychDoc) ? '#6a1b9a' : '#f57f17'}">
            🧩 Psikotes: ${p.psychologyScore ?? psychDoc?.totalScore ?? 0} Poin (${escHtml(p.psychologyResult || psychDoc?.recommendation || 'Belum Tes')})
          </span>
          <span class="badge ${p.kesehatanStatus ? 'badge-success' : 'badge-warning'}" style="font-size:.78rem;padding:5px 10px">
            🏥 Health: ${p.kesehatanStatus ? getStatusBadgeKesehatan(p.kesehatanStatus) : 'Belum Tes'}
          </span>
          <button class="btn btn-xs btn-warning ml-8" onclick="closeModalDirect(); modalEditPelamar('${id}')">✏️ Edit Pelamar</button>
          <button class="btn btn-xs btn-primary" onclick="cetakFormPelamar('${id}')">🖨️ Cetak Form</button>
        </div>
      </div>

      <!-- SEKSI I: IDENTITAS PRIBADI -->
      <div class="card mb-12" style="border-left:4px solid var(--primary)">
        <div class="fw-700 color-primary mb-8">I. IDENTITAS PRIBADI</div>
        <div class="grid-2 text-sm" style="gap:8px">
          <div><b>Nama Lengkap:</b> ${escHtml(p.nama)}</div>
          <div><b>Nama Sebelumnya:</b> ${escHtml(p.namaSebelumnya || '-')}</div>
          <div><b>Tempat, Tgl Lahir:</b> ${escHtml(p.tempatLahir || '-')}, ${formatDate(p.tanggalLahir)} (${p.usia || '-'} thn)</div>
          <div><b>Jenis Kelamin:</b> ${escHtml(p.jenisKelamin || '-')}</div>
          <div><b>Agama:</b> ${escHtml(p.agama || '-')}</div>
          <div><b>Kewarganegaraan:</b> ${escHtml(p.kewarganegaraan || '-')}</div>
          <div><b>NIK (KTP):</b> ${escHtml(p.nik || '-')} (${escHtml(p.kotaKtp || '-')})</div>
          <div><b>SIM:</b> ${escHtml(p.sim || '-')}</div>
          <div><b>Golongan Darah:</b> ${escHtml(p.golDarah || '-')}</div>
          <div><b>Status Nikah:</b> ${escHtml(p.statusNikah || '-')} ${p.tglStatusNikah ? '(' + formatDate(p.tglStatusNikah) + ')' : ''}</div>
          <div><b>No. HP / WA:</b> ${escHtml(p.telepon || '-')}</div>
          <div><b>Email:</b> ${escHtml(p.email || '-')}</div>
          <div style="grid-column: span 2"><b>Alamat Tetap (KTP):</b> ${escHtml(p.alamatTetap || '-')}</div>
          <div style="grid-column: span 2"><b>Alamat Sekarang (Domisili):</b> ${escHtml(p.alamatSekarang || '-')}</div>
        </div>
      </div>

      <!-- SEKSI II: KELUARGA DAN LINGKUNGAN -->
      <div class="card mb-12" style="border-left:4px solid var(--info)">
        <div class="fw-700 color-primary mb-8">II. KELUARGA DAN LINGKUNGAN</div>
        <div class="grid-2 text-sm mb-12" style="gap:8px">
          <div><b>Suami / Istri:</b> ${escHtml(p.namaPasangan || '-')}</div>
          <div><b>TTL Suami/Istri:</b> ${escHtml(p.ttlPasangan || '-')}</div>
          <div><b>Pendidikan:</b> ${escHtml(p.pendidikanPasangan || '-')}</div>
          <div><b>Telp/HP:</b> ${escHtml(p.telpPasangan || '-')}</div>
          <div style="grid-column: span 2"><b>Pekerjaan Suami/Istri:</b> ${escHtml(p.pekerjaanPasangan || '-')}</div>
        </div>

        <div class="fw-700 text-xs mb-4">Anak-anak:</div>
        ${renderArrayTable(p.anak, ['Nama Anak', 'TTL', 'Pendidikan', 'Telp/HP'], ['nama', 'ttl', 'pendidikan', 'telp'])}

        <div class="grid-2 text-sm mt-12 mb-12" style="gap:8px">
          <div><b>Orang Tua / Wali:</b> ${escHtml(p.namaOrangTua || '-')}</div>
          <div><b>Pekerjaan Ortu:</b> ${escHtml(p.pekerjaanOrangTua || '-')}</div>
          <div style="grid-column: span 2"><b>Alamat Ortu:</b> ${escHtml(p.alamatOrangTua || '-')}</div>
        </div>

        <div class="fw-700 text-xs mb-4">Saudara Kandung:</div>
        ${renderArrayTable(p.saudara, ['Nama', 'Usia', 'Pendidikan / Pekerjaan', 'Telp/HP'], ['nama', 'usia', 'pekerjaan', 'telp'])}

        <div class="fw-700 text-xs mt-12 mb-4">Kerabat Dekat Tidak Serumah:</div>
        ${renderArrayTable(p.kerabat, ['Nama', 'Hubungan', 'Pekerjaan', 'Telp/HP'], ['nama', 'hubungan', 'pekerjaan', 'telp'])}

        <div class="grid-2 text-sm mt-12" style="gap:8px">
          <div><b>Status Rumah:</b> ${escHtml(p.statusRumah || '-')}</div>
          <div><b>Bantuan Keuangan:</b> ${escHtml(p.dapatBantuan || '-')} ${p.sumberBantuan ? '(' + escHtml(p.sumberBantuan) + ')' : ''}</div>
          <div><b>Tanggungan Lain:</b> ${escHtml(p.adaTanggunganLain || '-')} ${p.rincianTanggunganLain ? '(' + escHtml(p.rincianTanggunganLain) + ')' : ''}</div>
          <div><b>Meninggalkan Keluarga:</b> ${escHtml(p.pernahTinggalkanKeluarga || '-')} ${p.rincianTinggalkanKeluarga ? '(' + escHtml(p.rincianTinggalkanKeluarga) + ')' : ''}</div>
        </div>
      </div>

      <!-- SEKSI III: RIWAYAT PENDIDIKAN -->
      <div class="card mb-12" style="border-left:4px solid var(--success)">
        <div class="fw-700 color-primary mb-8">III. RIWAYAT PENDIDIKAN</div>
        <div class="fw-700 text-xs mb-4">Pendidikan Formal:</div>
        ${renderArrayTable(p.pendidikanFormal, ['Tingkat', 'Dari', 'Sampai', 'Sekolah/Kampus', 'Jurusan', 'Kota', 'Ijazah'], ['tingkat', 'dari', 'sampai', 'sekolah', 'jurusan', 'kota', 'ijazah'])}

        <div class="fw-700 text-xs mt-12 mb-4">Kursus / Training / Sertifikasi:</div>
        ${renderArrayTable(p.kursus, ['Bidang', 'Lamanya', 'Tempat'], ['bidang', 'lamanya', 'tempat'])}

        <div class="text-sm mt-12 mb-8">
          <div><b>Pendidikan Paling Puas & Sebabnya:</b><br><span style="color:#555">${escHtml(p.pendidikanPalingPuas || '-')}</span></div>
          <div class="mt-8"><b>Pendidikan Paling Tidak Puas & Sebabnya:</b><br><span style="color:#555">${escHtml(p.pendidikanPalingTidakPuas || '-')}</span></div>
          <div class="mt-8"><b>Pembiaya Pendidikan:</b> ${escHtml(p.pembiayaPendidikan || '-')}</div>
        </div>

        <div class="fw-700 text-xs mt-12 mb-4">Penguasaan Bahasa Asing & Daerah:</div>
        ${renderArrayTable(p.bahasaAsing, ['Bahasa', 'Tertulis', 'Lisan', 'Keterangan'], ['bahasa', 'tertulis', 'lisan', 'keterangan'])}
      </div>

      <!-- SEKSI IV: PEKERJAAN -->
      <div class="card mb-12" style="border-left:4px solid var(--warning)">
        <div class="fw-700 color-primary mb-8">IV. REFERENSI KERJA / RIWAYAT PEKERJAAN</div>
        ${renderArrayTable(p.pengalamanKerja, ['Perusahaan', 'Tahun', 'Jabatan', 'Gaji', 'Alasan Pindah'], ['perusahaan', 'tahun', 'jabatan', 'gaji', 'alasan'])}

        <div class="text-sm mt-12">
          <div><b>Tugas Jabatan Terakhir:</b><br><span style="color:#555">${escHtml(p.tugasTerakhir || '-')}</span></div>
          <div class="mt-8"><b>Jumlah Bawahan (2 Thn Terakhir):</b> ${escHtml(p.jumlahBawahan || '-')}</div>
          <div class="mt-8"><b>Pernah Perubahan/Pembaharuan:</b> ${escHtml(p.pernahPerubahan || '-')} ${p.rincianPerubahan ? '(' + escHtml(p.rincianPerubahan) + ')' : ''}</div>
        </div>
      </div>

      <!-- SEKSI V: REFERENSI DIRI -->
      <div class="card mb-12" style="border-left:4px solid #6a1b9a">
        <div class="fw-700 color-primary mb-8">V. REFERENSI DIRI (NON-KELUARGA)</div>
        ${renderArrayTable(p.referensiDiri, ['Nama', 'Alamat/Telp Kantor', 'Jabatan', 'Hubungan'], ['nama', 'alamat', 'jabatan', 'hubungan'])}
      </div>

      <!-- SEKSI VI: MINAT & KONSEP DIRI -->
      <div class="card mb-12" style="border-left:4px solid #00838f">
        <div class="fw-700 color-primary mb-8">VI. MINAT DAN KONSEP DIRI</div>
        <div class="text-sm">
          <div><b>Jabatan Dituju:</b> ${escHtml(p.jabatanDituju || p.posisi || '-')}</div>
          <div class="mt-8"><b>Alasan Ingin Kerja Pada Jabatan Itu:</b><br><span style="color:#555">${escHtml(p.alasanJabatan || '-')}</span></div>
          <div class="mt-8"><b>Pengetahuan Tugas & Tanggung Jawab Jabatan:</b><br><span style="color:#555">${escHtml(p.pengetahuanJabatan || '-')}</span></div>
          <div class="mt-8"><b>Lingkungan Disukai:</b> ${escHtml(p.lingkunganDisukai || '-')} (Sebab: ${escHtml(p.sebabDisukai || '-')})</div>
          <div class="mt-8"><b>Lingkungan Tidak Disukai:</b> ${escHtml(p.lingkunganTidakDisukai || '-')} (Sebab: ${escHtml(p.sebabTidakDisukai || '-')})</div>
          <div class="mt-8"><b>Cita-cita Hidup:</b><br><span style="color:#555">${escHtml(p.citaCita || '-')}</span></div>
          <div class="mt-8"><b>Hal Paling Sulit Mengambil Keputusan:</b><br><span style="color:#555">${escHtml(p.kesulitanKeputusan || '-')}</span></div>
        </div>
      </div>

      <!-- SEKSI VII: AKTIVITAS SOSIAL -->
      <div class="card mb-12" style="border-left:4px solid #ef6c00">
        <div class="fw-700 color-primary mb-8">VII. AKTIVITAS SOSIAL DAN KEMASYARAKATAN</div>
        <div class="text-sm mb-12">
          <div><b>Hobi / Kegemaran:</b> ${escHtml(p.hobi || '-')}</div>
          <div class="mt-8"><b>Mengisi Waktu Luang:</b> ${escHtml(p.waktuLuang || '-')}</div>
          <div class="mt-8"><b>Pernah Keluar Negeri:</b> ${escHtml(p.pernahLuarNegeri || '-')} ${p.rincianLuarNegeri ? '(' + escHtml(p.rincianLuarNegeri) + ')' : ''}</div>
        </div>

        <div class="fw-700 text-xs mb-4">Organisasi Diikuti:</div>
        ${renderArrayTable(p.organisasi, ['Nama Organisasi', 'Periode', 'Jabatan', 'Keterangan'], ['namaOrganisasi', 'periode', 'jabatan', 'keterangan'])}

        <div class="text-sm mt-12">
          <div><b>Faktor Kekuatan Diri:</b><br><span style="color:#555">${escHtml(p.kekuatanDiri || '-')}</span></div>
          <div class="mt-8"><b>Faktor Perlu Diperbaiki:</b><br><span style="color:#555">${escHtml(p.kelemahanDiri || '-')}</span></div>
        </div>
      </div>

      <!-- SEKSI VIII: INTERN PERUSAHAAN & IX: LAIN-LAIN -->
      <div class="card mb-12" style="border-left:4px solid #37474f">
        <div class="fw-700 color-primary mb-8">VIII. INTERN PERUSAHAAN & IX. LAIN-LAIN</div>
        <div class="grid-2 text-sm" style="gap:8px">
          <div><b>Gaji Minimal Diharapkan:</b> ${p.gajiDiharapkan ? formatCurrency(p.gajiDiharapkan) : '-'}</div>
          <div><b>Mulai Bekerja:</b> ${escHtml(p.tglMulaiKerja || '-')}</div>
          <div><b>Fasilitas Diharapkan:</b> ${escHtml(p.fasilitasDiharapkan || '-')}</div>
          <div><b>Bersedia Ditempatkan di Unit Lain:</b> ${escHtml(p.bersediaDitempatkan || '-')} ${p.alasanTidakBersedia ? '(' + escHtml(p.alasanTidakBersedia) + ')' : ''}</div>
          <div><b>Kendaraan Dimiliki:</b> ${escHtml(p.kendaraan || '-')}</div>
          <div><b>Pernah Sakit Keras/Lama:</b> ${escHtml(p.pernahSakitKeras || '-')} ${p.rincianSakitKeras ? '(' + escHtml(p.rincianSakitKeras) + ')' : ''}</div>
          <div><b>Gangguan Jasmani/Jiwa:</b> ${escHtml(p.gangguanJasmani || 'Baik-baik saja')}</div>
          <div><b>Kesehatan Keluarga:</b> ${escHtml(p.kesehatanKeluarga || 'Baik-baik saja')}</div>
          <div style="grid-column: span 2"><b>Reputasi Nasional/Internasional:</b> ${escHtml(p.reputasi || '-')}</div>
        </div>
      </div>

      <!-- SEKSI X: HASIL DETAIL TES PSIKOLOGI IJEF -->
      <div class="card mb-12" style="border-left:4px solid #6a1b9a;background:#fcf8ff">
        <div class="fw-700 mb-8" style="color:#6a1b9a;font-size:.95rem">X. HASIL DETAIL TES PSIKOLOGI CALON KARYAWAN</div>

        <div class="flex justify-between items-center mb-12 flex-wrap gap-8">
          <div>
            <div class="text-xs color-gray">Rekomendasi Akhir Psikotes:</div>
            <div class="fw-700" style="font-size:1rem;color:${((p.psychologyScore ?? psychDoc?.totalScore ?? 0) >= 60) ? '#2e7d32' : '#c62828'}">
              ${escHtml(p.psychologyResult || psychDoc?.recommendation || 'Belum Ada Hasil')}
            </div>
          </div>
          <span class="badge" style="background:#f3e5f5;color:#6a1b9a;font-size:.88rem;padding:6px 14px;font-weight:700">
            Total Skor: ${p.psychologyScore ?? psychDoc?.totalScore ?? 0} / 100 Poin
          </span>
        </div>

        <div class="text-xs fw-700 mb-6 color-gray">Rincian Nilai Per Sub-kategori Tes Psikologi:</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px" class="text-xs">
          <div style="background:#fff;padding:8px 10px;border-radius:6px;border:1px solid #e1bee7">
            <div class="color-gray">🗣️ Verbal & Bahasa</div>
            <div class="fw-700 mt-2" style="font-size:.95rem;color:#6a1b9a">${psychDoc?.verbalScore !== undefined ? psychDoc.verbalScore + ' Poin' : '-'}</div>
          </div>
          <div style="background:#fff;padding:8px 10px;border-radius:6px;border:1px solid #e1bee7">
            <div class="color-gray">🔢 Deret & Hitungan</div>
            <div class="fw-700 mt-2" style="font-size:.95rem;color:#6a1b9a">${psychDoc?.hitunganScore !== undefined ? psychDoc.hitunganScore + ' Poin' : '-'}</div>
          </div>
          <div style="background:#fff;padding:8px 10px;border-radius:6px;border:1px solid #e1bee7">
            <div class="color-gray">🧩 Logika & Penalaran</div>
            <div class="fw-700 mt-2" style="font-size:.95rem;color:#6a1b9a">${psychDoc?.logikaScore !== undefined ? psychDoc.logikaScore + ' Poin' : '-'}</div>
          </div>
          <div style="background:#fff;padding:8px 10px;border-radius:6px;border:1px solid #e1bee7">
            <div class="color-gray">🎯 Ketelitian Data</div>
            <div class="fw-700 mt-2" style="font-size:.95rem;color:#6a1b9a">${psychDoc?.ketelitianScore !== undefined ? psychDoc.ketelitianScore + ' Poin' : '-'}</div>
          </div>
          <div style="background:#fff;padding:8px 10px;border-radius:6px;border:1px solid #e1bee7">
            <div class="color-gray">📐 Kemampuan Spasial</div>
            <div class="fw-700 mt-2" style="font-size:.95rem;color:#6a1b9a">${psychDoc?.spasialScore !== undefined ? psychDoc.spasialScore + ' Poin' : '-'}</div>
          </div>
        </div>
      </div>

      <div class="flex gap-8 justify-end mt-16">
        <button class="btn btn-warning" onclick="closeModalDirect(); modalEditPelamar('${id}')">✏️ Edit Data Pelamar</button>
        <button class="btn btn-primary" onclick="cetakFormPelamar('${id}')">🖨️ Cetak Form Isian (PDF)</button>
        <button class="btn btn-outline" onclick="closeModalDirect()">Tutup</button>
      </div>

    </div>
  `, true);
}

async function modalEditPelamar(id) {
  const doc = await db.collection('hrd_pelamar').doc(id).get();
  if (!doc.exists) return toast('Data pelamar tidak ditemukan', 'warning');
  const p = doc.data();

  openModal(`
    <div class="modal-title">✏️ Edit Data Pelamar — ${escHtml(p.nama)}</div>
    <div style="max-height:75vh;overflow-y:auto;padding-right:6px">
      <div class="fw-700 color-primary mb-8 text-sm">I. Informasi Utama Pelamar</div>
      <div class="grid-2 mb-8">
        <div class="form-group"><label>Nama Pelamar *</label><input class="form-control" id="edPlNama" value="${escHtml(p.nama || '')}"></div>
        <div class="form-group"><label>Posisi Dilamar</label><input class="form-control" id="edPlPosisi" value="${escHtml(p.posisi || '')}"></div>
      </div>
      <div class="grid-2 mb-8">
        <div class="form-group"><label>No. HP / WA</label><input class="form-control" id="edPlHp" value="${escHtml(p.telepon || '')}"></div>
        <div class="form-group"><label>Email</label><input class="form-control" id="edPlEmail" value="${escHtml(p.email || '')}"></div>
      </div>
      <div class="grid-2 mb-8">
        <div class="form-group"><label>NIK (KTP)</label><input class="form-control" id="edPlNik" value="${escHtml(p.nik || '')}"></div>
        <div class="form-group"><label>Tempat Lahir</label><input class="form-control" id="edPlTempatLahir" value="${escHtml(p.tempatLahir || '')}"></div>
      </div>
      <div class="grid-2 mb-8">
        <div class="form-group"><label>Tanggal Lahir</label><input type="date" class="form-control" id="edPlTglLahir" value="${p.tanggalLahir || ''}"></div>
        <div class="form-group"><label>Jenis Kelamin</label><select class="form-control" id="edPlJk">
          <option value="">- Pilih -</option>
          <option value="Laki-laki" ${p.jenisKelamin === 'Laki-laki' ? 'selected' : ''}>Laki-laki</option>
          <option value="Perempuan" ${p.jenisKelamin === 'Perempuan' ? 'selected' : ''}>Perempuan</option>
        </select></div>
      </div>
      <div class="form-group mb-8"><label>Alamat Domisili / Sekarang</label><textarea class="form-control" id="edPlAlamat" rows="2">${escHtml(p.alamatSekarang || p.alamatTetap || '')}</textarea></div>

      <div class="fw-700 color-primary mt-16 mb-8 text-sm">II. Hasil Tes & Status Assessment</div>
      <div class="grid-3 mb-8">
        <div class="form-group"><label>Profil DISC</label><input class="form-control" id="edPlDisc" value="${escHtml(p.discProfile || '')}" placeholder="Cth: ADVISOR"></div>
        <div class="form-group"><label>Skor Psikotes</label><input type="number" class="form-control" id="edPlPsych" value="${p.psychologyScore !== undefined ? p.psychologyScore : ''}" placeholder="Cth: 74"></div>
        <div class="form-group"><label>Status Kesehatan</label><select class="form-control" id="edPlHealth">
          <option value="">- Belum Tes -</option>
          <option value="sehat" ${p.kesehatanStatus === 'sehat' ? 'selected' : ''}>Sehat / Memenuhi</option>
          <option value="perlu_pemeriksaan" ${p.kesehatanStatus === 'perlu_pemeriksaan' ? 'selected' : ''}>Perlu Pemeriksaan Lanjut</option>
          <option value="tidak_sehat" ${p.kesehatanStatus === 'tidak_sehat' ? 'selected' : ''}>Tidak Sehat</option>
        </select></div>
      </div>
    </div>
    <div class="flex gap-8 justify-end mt-16">
      <button class="btn btn-primary" onclick="simpanEditPelamar('${id}')">💾 Simpan Perubahan</button>
      <button class="btn btn-outline" onclick="closeModalDirect()">Batal</button>
    </div>
  `, true);
}

async function simpanEditPelamar(id) {
  const nama = document.getElementById('edPlNama').value.trim();
  if (!nama) return toast('Nama pelamar wajib diisi', 'warning');

  const payload = {
    nama: nama,
    posisi: document.getElementById('edPlPosisi').value.trim(),
    telepon: document.getElementById('edPlHp').value.trim(),
    email: document.getElementById('edPlEmail').value.trim(),
    nik: document.getElementById('edPlNik').value.trim(),
    tempatLahir: document.getElementById('edPlTempatLahir').value.trim(),
    tanggalLahir: document.getElementById('edPlTglLahir').value,
    jenisKelamin: document.getElementById('edPlJk').value,
    alamatSekarang: document.getElementById('edPlAlamat').value.trim(),
    discProfile: document.getElementById('edPlDisc').value.trim(),
    kesehatanStatus: document.getElementById('edPlHealth').value,
    updatedAt: new Date().toISOString(),
  };

  const psychVal = document.getElementById('edPlPsych').value;
  if (psychVal !== '') {
    payload.psychologyScore = Number(psychVal);
    payload.psychologyStatus = 'Selesai';
  }
  if (payload.discProfile) {
    payload.discStatus = 'Selesai';
  }

  await db.collection('hrd_pelamar').doc(id).update(payload);

  try {
    const kSnap = await db.collection('hrd_kandidat').where('nama', '==', nama).get();
    if (!kSnap.empty) {
      kSnap.forEach(doc => {
        db.collection('hrd_kandidat').doc(doc.id).update({
          nama: payload.nama,
          posisi: payload.posisi,
          kontak: payload.telepon || payload.email,
          discProfile: payload.discProfile || undefined,
          psychologyScore: payload.psychologyScore !== undefined ? payload.psychologyScore : undefined,
          kesehatanStatus: payload.kesehatanStatus || undefined,
          updatedAt: new Date().toISOString()
        });
      });
    }
  } catch(e) {
    console.warn('Gagal sync update ke hrd_kandidat:', e);
  }

  closeModalDirect();
  toast('Data pelamar berhasil diperbarui', 'success');
  if (typeof filterTblPelamar === 'function') filterTblPelamar();
}

async function cetakFormPelamar(id) {
  const doc = await db.collection('hrd_pelamar').doc(id).get();
  if (!doc.exists) return toast('Data tidak ditemukan', 'warning');
  const p = doc.data();

  // Fetch psychology test details
  let psychDoc = null;
  try {
    let pSnap = await db.collection('hrd_psychology_results').where('pelamarId', '==', id).get();
    if (pSnap.empty && p.nama) {
      pSnap = await db.collection('hrd_psychology_results').where('nama', '==', p.nama).get();
    }
    if (!pSnap.empty) psychDoc = pSnap.docs[0].data();
  } catch (e) { console.warn(e); }

  const win = window.open('', '_blank');
  win.document.write(`<html><head><title>Form Isian Data Pelamar - ${escHtml(p.nama)}</title>
  <style>
    body{font-family:'Segoe UI',Times,serif;padding:30px;max-width:850px;margin:auto;font-size:12px;color:#000;line-height:1.5}
    h2,h3{text-align:center;margin:4px 0}
    .header{text-align:center;border-bottom:2px solid #000;padding-bottom:10px;margin-bottom:20px}
    .sec-head{font-weight:bold;background:#eee;padding:6px 8px;margin:15px 0 8px 0;border:1px solid #aaa}
    table{width:100%;border-collapse:collapse;margin:8px 0 14px 0}
    td,th{padding:5px 8px;border:1px solid #666;font-size:11px}
    th{background:#f0f0f0}
    .no-border td{border:none;padding:3px 6px}
    .sign{display:flex;justify-content:space-between;margin-top:40px;text-align:center}
    .sign div{width:220px}
    @media print{button{display:none}}
  </style></head><body>
  <div class="header">
    <h2>LPK IJEF CORP</h2>
    <h3>DATA PRIBADI PELAMAR KERJA</h3>
  </div>

  <div class="sec-head">I. IDENTITAS PRIBADI</div>
  <table class="no-border">
    <tr><td width="25%"><b>Posisi Dilamar</b></td><td width="2%">:</td><td><b>${escHtml(p.posisi)}</b></td></tr>
    <tr><td>1. Nama Lengkap</td><td>:</td><td>${escHtml(p.nama)}</td></tr>
    <tr><td>2. Nama Sebelumnya</td><td>:</td><td>${escHtml(p.namaSebelumnya || '-')}</td></tr>
    <tr><td>3. Tempat, Tgl Lahir</td><td>:</td><td>${escHtml(p.tempatLahir || '-')}, ${formatDate(p.tanggalLahir)} (${p.usia || '-'} thn)</td></tr>
    <tr><td>4. Kewarganegaraan</td><td>:</td><td>${escHtml(p.kewarganegaraan || '-')}</td></tr>
    <tr><td>5. Jenis Kelamin</td><td>:</td><td>${escHtml(p.jenisKelamin || '-')}</td></tr>
    <tr><td>6. Alamat Tetap (KTP)</td><td>:</td><td>${escHtml(p.alamatTetap || '-')} (Telp: ${escHtml(p.telpTetap || '-')})</td></tr>
    <tr><td>7. Alamat Sekarang</td><td>:</td><td>${escHtml(p.alamatSekarang || '-')} (Telp/WA: ${escHtml(p.telepon || '-')})</td></tr>
    <tr><td>8. Agama</td><td>:</td><td>${escHtml(p.agama || '-')}</td></tr>
    <tr><td>9. No KTP (NIK)</td><td>:</td><td>${escHtml(p.nik || '-')} (${escHtml(p.kotaKtp || '-')})</td></tr>
    <tr><td>10. SIM</td><td>:</td><td>${escHtml(p.sim || '-')}</td></tr>
    <tr><td>11. Golongan Darah</td><td>:</td><td>${escHtml(p.golDarah || '-')}</td></tr>
    <tr><td>12. Status Pernikahan</td><td>:</td><td>${escHtml(p.statusNikah || '-')} ${p.tglStatusNikah ? '(' + formatDate(p.tglStatusNikah) + ')' : ''}</td></tr>
  </table>

  <div class="sec-head">II. KELUARGA DAN LINGKUNGAN</div>
  <table class="no-border">
    <tr><td width="25%">1. Suami / Istri</td><td width="2%">:</td><td>${escHtml(p.namaPasangan || '-')} (TTL: ${escHtml(p.ttlPasangan || '-')}, Pend: ${escHtml(p.pendidikanPasangan || '-')}, Telp: ${escHtml(p.telpPasangan || '-')}, Kerja: ${escHtml(p.pekerjaanPasangan || '-')})</td></tr>
    <tr><td>2. Orang Tua / Wali</td><td>:</td><td>${escHtml(p.namaOrangTua || '-')} (Kerja: ${escHtml(p.pekerjaanOrangTua || '-')}, Alamat: ${escHtml(p.alamatOrangTua || '-')})</td></tr>
  </table>

  <b>Anak-Anak:</b>
  <table><thead><tr><th>No</th><th>Nama Anak</th><th>Tempat / Tgl Lahir</th><th>Pendidikan</th><th>Telp</th></tr></thead><tbody>
    ${(p.anak && p.anak.length) ? p.anak.map((a,i)=>`<tr><td>${i+1}</td><td>${escHtml(a.nama)}</td><td>${escHtml(a.ttl)}</td><td>${escHtml(a.pendidikan)}</td><td>${escHtml(a.telp)}</td></tr>`).join('') : '<tr><td colspan="5" style="text-align:center">-</td></tr>'}
  </tbody></table>

  <b>Saudara Kandung:</b>
  <table><thead><tr><th>No</th><th>Nama</th><th>Usia</th><th>Pendidikan / Pekerjaan</th><th>Telp</th></tr></thead><tbody>
    ${(p.saudara && p.saudara.length) ? p.saudara.map((s,i)=>`<tr><td>${i+1}</td><td>${escHtml(s.nama)}</td><td>${escHtml(s.usia)}</td><td>${escHtml(s.pekerjaan)}</td><td>${escHtml(s.telp)}</td></tr>`).join('') : '<tr><td colspan="5" style="text-align:center">-</td></tr>'}
  </tbody></table>

  <table class="no-border">
    <tr><td width="30%">Status Rumah Tempat Tinggal</td><td width="2%">:</td><td>${escHtml(p.statusRumah || '-')}</td></tr>
    <tr><td>Dapat Bantuan Keuangan</td><td>:</td><td>${escHtml(p.dapatBantuan || '-')} ${p.sumberBantuan ? '(' + escHtml(p.sumberBantuan) + ')' : ''}</td></tr>
    <tr><td>Tanggungan Lain</td><td>:</td><td>${escHtml(p.adaTanggunganLain || '-')} ${p.rincianTanggunganLain ? '(' + escHtml(p.rincianTanggunganLain) + ')' : ''}</td></tr>
  </table>

  <div class="sec-head">III. RIWAYAT PENDIDIKAN</div>
  <b>Pendidikan Formal:</b>
  <table><thead><tr><th>Tingkat</th><th>Dari</th><th>Sampai</th><th>Nama Sekolah / PT</th><th>Jurusan</th><th>Kota</th><th>Ijazah</th></tr></thead><tbody>
    ${(p.pendidikanFormal && p.pendidikanFormal.length) ? p.pendidikanFormal.map(f=>`<tr><td>${escHtml(f.tingkat)}</td><td>${escHtml(f.dari)}</td><td>${escHtml(f.sampai)}</td><td>${escHtml(f.sekolah)}</td><td>${escHtml(f.jurusan)}</td><td>${escHtml(f.kota)}</td><td>${escHtml(f.ijazah)}</td></tr>`).join('') : ''}
  </tbody></table>

  <b>Kursus / Training:</b>
  <table><thead><tr><th>Bidang</th><th>Lamanya</th><th>Tempat / Lembaga</th></tr></thead><tbody>
    ${(p.kursus && p.kursus.length) ? p.kursus.map(k=>`<tr><td>${escHtml(k.bidang)}</td><td>${escHtml(k.lamanya)}</td><td>${escHtml(k.tempat)}</td></tr>`).join('') : '<tr><td colspan="3" style="text-align:center">-</td></tr>'}
  </tbody></table>

  <div class="sec-head">IV. REFERENSI KERJA / PEKERJAAN</div>
  <table><thead><tr><th>Nama Perusahaan</th><th>Tahun</th><th>Jabatan</th><th>Gaji Terakhir</th><th>Alasan Pindah</th></tr></thead><tbody>
    ${(p.pengalamanKerja && p.pengalamanKerja.length) ? p.pengalamanKerja.map(pk=>`<tr><td>${escHtml(pk.perusahaan)}</td><td>${escHtml(pk.tahun)}</td><td>${escHtml(pk.jabatan)}</td><td>${escHtml(pk.gaji)}</td><td>${escHtml(pk.alasan)}</td></tr>`).join('') : '<tr><td colspan="5" style="text-align:center">-</td></tr>'}
  </tbody></table>

  <div class="sec-head">VIII. INTERN PERUSAHAAN & HASIL TES ASSESSMENT</div>
  <table class="no-border">
    <tr><td width="35%">Gaji Minimal Diharapkan</td><td width="2%">:</td><td><b>${p.gajiDiharapkan ? formatCurrency(p.gajiDiharapkan) : '-'}</b></td></tr>
    <tr><td>Dapat Mulai Bekerja</td><td>:</td><td>${escHtml(p.tglMulaiKerja || '-')}</td></tr>
    <tr><td>Fasilitas Diharapkan</td><td>:</td><td>${escHtml(p.fasilitasDiharapkan || '-')}</td></tr>
    <tr><td>Bersedia Ditempatkan di Unit Lain</td><td>:</td><td>${escHtml(p.bersediaDitempatkan || '-')}</td></tr>
    <tr><td>1. Hasil Tes DISC</td><td>:</td><td><b>${escHtml(p.discProfile || 'Belum Tes')} (${escHtml(p.discPattern || '-')})</b></td></tr>
    <tr><td>2. Hasil Tes Psikologi IJEF</td><td>:</td><td><b>${p.psychologyScore !== undefined ? p.psychologyScore + ' Poin — ' + escHtml(p.psychologyResult || '-') : (psychDoc?.totalScore !== undefined ? psychDoc.totalScore + ' Poin — ' + escHtml(psychDoc.recommendation || '-') : 'Belum Tes')}</b></td></tr>
    <tr><td>3. Hasil Test Kesehatan</td><td>:</td><td><b>${p.kesehatanStatus ? escHtml(p.kesehatanStatus.toUpperCase()) : 'Belum Tes'}</b></td></tr>
  </table>

  <br><b>Rincian Sub-kategori Nilai Tes Psikologi IJEF:</b>
  <table>
    <thead>
      <tr>
        <th style="text-align:center">Total Skor</th>
        <th style="text-align:center">Verbal & Bahasa (Max 20)</th>
        <th style="text-align:center">Deret & Hitungan (Max 40)</th>
        <th style="text-align:center">Logika & Penalaran (Max 20)</th>
        <th style="text-align:center">Ketelitian (Max 10)</th>
        <th style="text-align:center">Spasial (Max 10)</th>
        <th style="text-align:center">Rekomendasi Akhir</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="text-align:center"><b>${p.psychologyScore ?? psychDoc?.totalScore ?? '-'} / 100</b></td>
        <td style="text-align:center">${psychDoc?.verbalScore !== undefined ? psychDoc.verbalScore + ' Poin' : '-'}</td>
        <td style="text-align:center">${psychDoc?.hitunganScore !== undefined ? psychDoc.hitunganScore + ' Poin' : '-'}</td>
        <td style="text-align:center">${psychDoc?.logikaScore !== undefined ? psychDoc.logikaScore + ' Poin' : '-'}</td>
        <td style="text-align:center">${psychDoc?.ketelitianScore !== undefined ? psychDoc.ketelitianScore + ' Poin' : '-'}</td>
        <td style="text-align:center">${psychDoc?.spasialScore !== undefined ? psychDoc.spasialScore + ' Poin' : '-'}</td>
        <td style="text-align:center"><b>${escHtml(p.psychologyResult || psychDoc?.recommendation || '-')}</b></td>
      </tr>
    </tbody>
  </table>

  <div class="sign">
    <div>
      <p>Mengetahui (HRD),</p><br><br><br><br>
      <p><b>_______________________</b></p>
    </div>
    <div>
      <p>Garut, ${formatDate(p.createdAt)}<br>Pelamar,</p><br><br><br>
      <p><b>${escHtml(p.nama)}</b></p>
    </div>
  </div>

  <div style="text-align:center;margin-top:30px">
    <button onclick="window.print()" style="padding:10px 24px;font-size:14px;cursor:pointer">🖨️ Cetak Dokumen</button>
  </div>
  </body></html>`);
}

function copyCandidateDiscLink(pelamarId, nama, posisi, kontak, gender, usia) {
  const url = `${window.location.origin}/disc-test.html?nama=${encodeURIComponent(nama)}&posisi=${encodeURIComponent(posisi)}&kontak=${encodeURIComponent(kontak||'')}&gender=${encodeURIComponent(gender||'')}&usia=${encodeURIComponent(usia||'')}&pelamarId=${pelamarId}#calon`;
  navigator.clipboard.writeText(url).then(() => {
    toast(`🧠 Link Tes DISC untuk ${nama} disalin!`, 'success');
  }).catch(() => prompt('Salin Link Tes DISC:', url));
}

function copyCandidatePsychologyLink(pelamarId, nama, posisi, kontak, gender, usia) {
  const url = `${window.location.origin}/psychology-test.html?nama=${encodeURIComponent(nama)}&posisi=${encodeURIComponent(posisi)}&kontak=${encodeURIComponent(kontak||'')}&gender=${encodeURIComponent(gender||'')}&usia=${encodeURIComponent(usia||'')}&pelamarId=${pelamarId}`;
  navigator.clipboard.writeText(url).then(() => {
    toast(`🧩 Link Tes Psikologi untuk ${nama} disalin!`, 'success');
  }).catch(() => prompt('Salin Link Tes Psikologi:', url));
}

function copyCandidateHealthLink(pelamarId, healthTestId) {
  const url = `${window.location.origin}/test-kesehatan.html?pelamarId=${pelamarId}${healthTestId ? '&id=' + healthTestId : ''}`;
  navigator.clipboard.writeText(url).then(() => {
    toast('🏥 Link Test Kesehatan disalin!', 'success');
  }).catch(() => prompt('Salin Link Test Kesehatan:', url));
}

window.copyLinkPelamar = copyLinkPelamar;
window.copyLinkDISC = copyLinkDISC;
window.copyLinkPsychology = copyLinkPsychology;
window.copyLinkTestKesehatan = copyLinkTestKesehatan;
window.copyCandidateDiscLink = copyCandidateDiscLink;
window.copyCandidatePsychologyLink = copyCandidatePsychologyLink;
window.copyCandidateHealthLink = copyCandidateHealthLink;
window.renderFormPelamarMgmt = renderFormPelamarMgmt;
window.modalDetailPelamar = modalDetailPelamar;
window.modalEditPelamar = modalEditPelamar;
window.simpanEditPelamar = simpanEditPelamar;
window.cetakFormPelamar = cetakFormPelamar;

