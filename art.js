// Original 44 × 40 sample pattern, drawn in bead coordinates.
function studioCat() {
    const art = document.createElement('canvas');
    art.width = 44;
    art.height = 40;
    const pen = art.getContext('2d', { willReadFrequently: true });
    const colors = {
        k: '#5A2121',
        b: '#A94023',
        s: '#E07935',
        o: '#FFA9AD',
        y: '#FFC365',
        a: '#FEAC4C',
        w: '#FFFBE1',
        t: '#FFE2CE',
        f: '#FFFFFF',
        p: '#F67E66',
        h: '#FC283C',
        m: '#64DE8C',
        g: '#1C9C4F',
        d: '#27523A',
        l: '#CAEB7B',
        v: '#AEB4F2',
        u: '#858EDD',
        r: '#494FC7',
        e: '#E2D3FF',
        n: '#F78FC3',
        c: '#FFDA45',
    };
    function row(y, x, str) {
        for (let i = 0; i < str.length; i++)
            if (str[i] !== '.') {
                pen.fillStyle = colors[str[i]];
                pen.fillRect(x + i, y, 1, 1);
            }
    }
    function sprite(x, y, lines) {
        lines.forEach((s, i) => row(i + y, x, s));
    }
    function span(y, l, r, col) {
        row(y, l, col.repeat(r - l + 1));
    }
    // Cushion, tail and paws
    sprite(4, 30, [
        '...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...',
        '..keeeeeeeeeeeeeeeeeeeeeeeeeeeeeek..',
        '.keeeeevvvvvvvvvvvvvvvvvvvvvvveeeek.',
        'kvvvveevvvvvvvvvvvvvvvvvvvvvveevvvvk',
        'kuuvvvveeeeeeevvvvvvvvvveeeeevvvuuvk',
        '.kruuvvuuuuvvveeeeeeeeeevuuuvvvurk.',
        '..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
    ]);
    sprite(26, 20, [
        '.........kkkk..',
        '........kkyyyk.',
        '........kyfyyk.',
        '........kyyyykk',
        '........ksbbssk',
        '.......kksbbbsk',
        '.......kyyyyysk',
        '......kyyyyysk.',
        '.....kyssbsskk.',
        '....kyysbbskk..',
        '....kyyyyssk...',
        '.....kkkkkk....',
    ]);
    sprite(19, 22, [
        '...kkkkkkkkk....',
        '..kyyyyssyyyk...',
        '.kyyyyyssysyyk..',
        'kyyyyyyssysyyyk.',
        'kyyyyyyyssyyyysk',
        'kyyyyyyyyyyyyysk',
        'kyyyyyyyyyyysssk',
        'kyykkkkkkyyybbsk',
        'kykwwwwwtkysbssk',
        'kkwwkwwkttksssk.',
        'kkkkkkkkkkkkkk..',
    ]);
    // Ears and broad cheeks
    sprite(9, 7, [
        '..kkk.............kkk..',
        '.kyyyk...........kyyyk.',
        '.kyyysk.........ksyyyk.',
        'kyppyyk.k k k k.kyyppyk'.replaceAll(' ', 'k'),
        'kyoppyykkkkkkkkkyyppoyk',
        'kyoopoyyyyyyyyyyyopooyk',
        'kyoppyysyyssyysyyyppoyk',
        'kyppyyssyyssyyssyyyppyk',
        'kysyyyssyyssyyssyyyyssk',
    ]);
    for (const [y, left, right] of [
        [16, 9, 31],
        [17, 8, 32],
        [18, 8, 32],
        [19, 7, 33],
        [20, 7, 33],
        [21, 7, 33],
        [22, 6, 34],
        [23, 6, 34],
        [24, 6, 34],
        [25, 7, 33],
        [26, 8, 32],
        [27, 9, 31],
        [28, 11, 29],
        [29, 14, 26],
    ]) {
        span(y, left, right, 'k');
        if (y === 29) continue;
        span(y, left + 1, right - 1, y < 23 ? 'y' : y < 27 ? 'w' : 't');
        if (y < 23) span(y, right - 2, right - 1, 'a');
    }
    row(16, 15, 'ssyyssyyss');
    row(17, 19, 'ss');
    row(18, 8, 'ksbyy');
    row(19, 7, 'kysbb');
    row(20, 7, 'kyyys');
    row(18, 28, 'yybsk');
    row(19, 29, 'bbsak');
    row(20, 29, 'syyak');
    for (const [y, x] of [
        [17, 19],
        [18, 18],
        [19, 17],
        [20, 17],
        [21, 16],
        [22, 13],
    ])
        span(y, x, 40 - x, 'w');
    row(22, 7, 'ssyyww');
    row(22, 28, 'wwyyss');
    row(23, 7, 'yyww');
    row(23, 30, 'wwyy');
    for (const x of [13, 25]) sprite(x, 19, ['kkk', 'fkk', 'kkk', 'kkk']);
    row(22, 19, 'kkk');
    row(23, 20, 'k');
    row(24, 17, 'k.k.k.k');
    row(25, 18, 'kk.kk');
    row(23, 10, 'ppp');
    row(23, 28, 'ppp');
    row(24, 10, 'ooo');
    row(24, 28, 'ooo');
    row(26, 8, 'ktt');
    row(26, 30, 'ttk');
    row(27, 12, 'wwwwwwwwwwwwwwww');
    // Front paws
    sprite(9, 28, ['..kkkkkk.', '.kwwwwwtk', 'kwwwwwwtk', 'kwwkwwktk', '.kkkkkkk.']);
    sprite(19, 28, ['.kkkkkk..', 'kwwwwwtk.', 'kwwwwwwtk', 'kwkwwkttk', '.kkkkkkk.']);
    // Little sprout
    sprite(14, 2, [
        '.........ddd..',
        '........dllld.',
        'ddddd..dllmmd.',
        'dlllmd.dmmmgd.',
        '.dmmmgdgmggd..',
        '..ddggdggdd...',
        '....ddgdd.....',
        '......gd......',
        '......dd......',
    ]);
    sprite(34, 7, ['.kk.kk.', 'khhkhhk', 'kfohhhk', 'kohhhhk', '.khhhk.', '..khk..', '...k...']);
    function star(x, y) {
        sprite(x, y, ['..b..', '.bcb.', 'bcwcb', '.bcb.', '..b..']);
    }
    star(2, 11);
    star(36, 14);
    sprite(3, 25, ['.s.', 'scs', '.s.']);
    sprite(30, 3, ['.s.', 'scs', '.s.']);
    return art;
}
