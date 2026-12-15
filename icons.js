// 16-unit pixel icons, use the current theme ink by default.
const shapes = {
    pencil: 'M2 14v-4l9-9 4 4-9 9zM9 3l4 4M3 10l3 3',
    eraser: 'M2 9l8-8 5 5-8 8H6zM5 6l5 5M6 14h9',
    bucket: 'M3 2l6 6M1 8l6-6 6 6-6 6zM2 9h10M14 11v3h-1v-2',
    eyedropper: 'M2 14v-3l7-7 3 3-7 7zM7 3l6 6M10 4l3-3 2 2-3 3',
    replace: 'M2 6V4h11l-3-3M13 4l-3 3M14 10v2H3l3-3M3 12l3 3',
    pan: 'M2 9V7h2l1 2V3h2v4-6h2v6-5h2v5-3h2v7l-2 3H6z',
    remove: 'M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4M5 5h6v6H5zM5 8h6M8 5v6',
    clear: 'M2 4h12M6 4V2h4v2M4 4v10h8V4M7 6v6M9 6v6',
    undo: 'M2 6h8l3 3v3l-2 2H7M6 2L2 6l4 4',
    redo: 'M14 6H6L3 9v3l2 2h4M10 2l4 4-4 4',
    merge: 'M1 2h4l4 6h5M1 14h4l4-6M11 5l3 3-3 3',
    mirror: 'M7 1v14M4 4v8H1zM11 4v8h3z',
    size: 'M2 2h12v12H2zM2 6h3M2 10h3M6 2v3M10 2v3',
    folder: 'M1 13V3h6l2 2h5v8zM1 7h14l-2 6H1z',
    image: 'M1 3h14v10H1zM1 11l5-5 4 4 2-2 3 3M11 5v2',
    globe: 'M5 1h6l4 4v6l-4 4H5l-4-4V5zM7 1L5 5v6l2 4M9 1l2 4v6l-2 4M1 8h14',
    moon: 'M7 1H5L1 5v6l4 4h6l4-4V9h-4L7 5zM12 1v5M10 3h5',
    sun: 'M5 5h6v6H5zM8 0v3M8 13v3M0 8h3M13 8h3M2 2l2 2M12 12l2 2M12 4l2-2M2 14l2-2',
    download: 'M8 1v9M4 6l4 4 4-4M2 10v4h12v-4',
    upload: 'M8 11V2M3 7l5-5 5 5M2 10v4h12v-4',
    copy: 'M5 5h9v10H5zM2 11V1h9v2',
    plus: 'M8 2v12M2 8h12',
    minus: 'M2 8h12',
    close: 'M3 3l10 10M13 3L3 13',
    board: 'M2 2h12v12H2zM5 4v2M8 4v2M11 4v2M5 7v2M8 7v2M11 7v2M5 10v2M8 10v2M11 10v2',
    right: 'M5 3l5 5-5 5',
    left: 'M11 3L6 8l5 5',
    expand: 'M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4',
    fit: 'M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4M5 5h6v6H5z',
    grid: 'M2 2h12v12H2zM6 2v12M10 2v12M2 6h12M2 10h12',
    beads: 'M5 1h6l4 4v6l-4 4H5l-4-4V5zM6 6h4v4H6z',
    crop: 'M4 1v11h11M1 4h11v11',
    contrast: 'M5 1h6l4 4v6l-4 4H5l-4-4V5zM8 1v14M10 2v12M12 4v8',
    link: 'M7 4l2-2h3l2 2v3l-2 2M9 12l-2 2H4l-2-2V9l2-2M5 11l6-6',
    tune: 'M1 4h4m4 0h6M5 2h4v4H5zM1 12h7m4 0h3M8 10h4v4H8z',
    eye: 'M1 8l5-5h4l5 5-5 5H6zM7 7h2v2H7z',
    check: 'M1 8l5 5 9-10',
    palette: 'M5 1h6l4 4v4l-2 2H9v4H5l-4-4V5zM5 5v2M8 3v2M11 5v2M4 9v2',
    chart: 'M2 13V8h3v5M7 13V3h3v10M12 13V6h2v7M1 14h14',
    tools: 'M2 2h3l3 3-1 2 7 6-1 1-7-6-2 1-3-3h3V4zM9 6l4-5 2 2-5 4M6 10l-4 4-1-1 4-4',
    canvas: 'M2 1h10v3h2v11H2zM5 6h6M5 9h5',
    skin: 'M1 2h11v5H1zM12 4h3v5H7v2M6 11h2v4H6z',
    panelLeft: 'M2 2h12v12H2zM6 2v12M2 6h4v4H2',
    panelRight: 'M2 2h12v12H2zM10 2v12M10 6h4v4h-4',
};
Object.assign(shapes, {
    dropper: shapes.eyedropper,
    pen: shapes.pencil,
    photo: shapes.image,
    scan: shapes.fit,
    brush: shapes.pencil,
});
const sprites = {
    farm: [
        '.......kk...kk..',
        '......kggkkkgGk.',
        '......kGGgkGGk..',
        '.......kkGkGk...',
        '....kkkkkGkk....',
        '...kyooyyookk...',
        '..kyywyyyyooOk..',
        '..koyyyyyoooOk..',
        '..koyyyyyooOk...',
        '.kyyyyooookk....',
        '.koyyyoOOOk.....',
        '.koyooOkkk......',
        'koyoOkk.........',
        'koOkk...........',
        '.kk.............',
    ],
    blocks: [
        '......kkkk......',
        '....kkggagkk....',
        '..kkggaggaGGkk..',
        'kkagggggggggGGkk',
        'kgkkggaaggGGkkGk',
        'kgggkkggGGkkGGGk',
        'kgagggkkkkGGGGBk',
        'koggogggkGGGBBOk',
        'krooggrykGGBOrOk',
        'koyrorookGOrOrOk',
        'kryoorrykOrOOOrk',
        'kkoyryookrOrOOkk',
        '..kkroyrkOOrkk..',
        '....kkookrkk....',
        '......kkkk......',
    ],
    coast: [
        '.......kk.......',
        '......kppk......',
        '.....kppppk.....',
        '....kkkkkkkk....',
        '.....kwbbwk.....',
        '....kkkkkkkk....',
        '.....kppppk.....',
        '.....kppppk.....',
        '....kwwwwwwk....',
        '....kwbbwvwk....',
        '....kppppppk....',
        '...kppppppppk...',
        'kkkwwwwkkwwwkkk.',
        '.bTTTbbTTTbbTTTb',
        'TTbbbTTbbbTTbbbT',
    ],
    arcade: [
        '....kkkkk.......',
        '...kpppppk......',
        '..kpwpppppk.....',
        '..kpwpppppk.....',
        '..kpppppppk.....',
        '...kPPPPPk......',
        '....kkkkk.......',
        '.....kwvk..kkk..',
        '.....kwvk.kTTTk.',
        '..kkkkkkkkkkkkk.',
        '.kbbbbbbbbbbbbbk',
        'kTTTTTTTTTTTTTTk',
        'kbbvvvvvvvvvvvbk',
        'kbbbbbbbbbbbbbbk',
        '.kkkkkkkkkkkkkk.',
    ],
    cat: [
        '.....GG..GG.....',
        '......gGGg......',
        '..kk...gg...kk..',
        '.kookkkkkkkkook.',
        '.kooyyoyyoyyook.',
        '.kooyyoyyoyyook.',
        '.kyyyyyyyyyyyyk.',
        'kyyykwwwwwwkyyyk',
        'kyyykwwwwwwkyyyk',
        'kowwwwwkkwwwwwok',
        'kpwwwwkwwkwwwwpk',
        '.kwwwwwwwwwwwwk.',
        '..kkkkkkkkkkkk..',
    ],
    upload: [
        '.....kkkkk.....',
        '....kwwwwwk....',
        '..kkwwwwwwwk...',
        '.kwwwwwwwwwkk..',
        'kwwwwwwkwwwwwk.',
        'kwwwwwkbkwwwwwk',
        'kwwwwkbbbkwwwwk',
        'kvwwkbbbbbkwvvk',
        '.kvvkkkbkkkvvk.',
        '..kkk.kbk.kkk..',
        '......kbk......',
        '......kkk......',
    ],
};
function icon(name) {
    const sprite = sprites[name];
    const palette = {
        k: '#362743',
        w: '#fffdf5',
        o: '#f68c49',
        y: '#ffb749',
        O: '#944129',
        r: '#b77b48',
        B: '#296445',
        a: '#c3ef76',
        T: '#54e3ea',
        P: '#bc2963',
        p: '#ff7e96',
        G: '#388454',
        g: '#9ada63',
        v: '#c8bbfa',
        b: '#9562ee',
    };
    let markup = '';
    if (sprite)
        sprite.forEach((row, y) =>
            [...row].forEach((ch, x) => {
                if (palette[ch])
                    markup +=
                        '<rect x="' +
                        x +
                        '" y="' +
                        (y + 1) +
                        '" width="1" height="1" fill="' +
                        palette[ch] +
                        '"/>';
            })
        );
    else markup = '<path d="' + shapes[name] + '" stroke="currentColor" fill="none" stroke-width="1.6"/>';
    return (
        '<svg class="ico" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">' + markup + '</svg>'
    );
}
function addIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach((el) =>
        el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
    );
}
