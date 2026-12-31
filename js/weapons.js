// ================= CS:AR WEAPONS SYSTEM (V2 — REAL 3D SPRITES) =================
window.CSWeapons = {
  rifle: {
    id: 'rifle',
    name: 'GALIL / FUZIL',
    shortName: 'FUZIL',
    auto: true,
    fireRateMs: 110,
    damage: 34,
    headshotDamage: 100,
    magSize: 30,
    maxReserve: 90,
    reloadMs: 1550,
    recoilClass: 'recoil-rifle',
    idleImg: 'assets/rifle_idle.png',
    reloadImg: 'assets/rifle_idle.png',
    rigClass: 'rig-rifle',
    muzzleTop: '-8%',
    muzzleLeft: '4%'
  },
  pistol: {
    id: 'pistol',
    name: 'USP TACTICAL',
    shortName: 'PISTOLA',
    auto: false,
    fireRateMs: 220,
    damage: 50,
    headshotDamage: 100,
    magSize: 12,
    maxReserve: 48,
    reloadMs: 1300,
    recoilClass: 'recoil-pistol',
    idleImg: 'assets/pistol_idle.png',
    reloadImg: 'assets/pistol_reload.png',
    rigClass: 'rig-pistol',
    muzzleTop: '-12%',
    muzzleLeft: '-4%'
  }
};
