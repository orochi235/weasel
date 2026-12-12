# @weasel-js/loupe

## 2.1.0

### Minor Changes

- 443c80a: An eyedropper given a loupe reads what a stationary lens magnifies when the pointer is over the lens, rather than the lens' own pixels.
  
  A point whose magnified source lies under the lens itself reads as nothing. The loupe model's new `sourceAt(p)` answers which surface point the presented pixel at `p` shows, for anything else that samples a surface carrying a stationary lens.
  
  <!-- entry: fix api -->
- c621102: `LOUPE_FACTOR_STOPS` names the factors a lens's zoom stops at, 1× to 64× in doublings, so every lens steps through the same ones.
  
  `LOUPE_FACTOR_MIN`, `LOUPE_FACTOR_MAX` and `nearestStopIndex` come with it.
  
  <!-- entry: api -->
- cf127d0: A loupe's aim takes a third mode, `'glass'`, which aims at the lens's own center so the lens shows what it sits over, and labkit's `LensAim` is now that same `LoupeAimMode`.
  
  `createLoupeModel({ aimMode: 'glass' })` and `setAimMode('glass')` aim there; `aimAt` takes a point only under `'follow'`. Switching mode leaves the aim where it stands. hud's `LoupeAimMode` re-export widens with it.
  
  <!-- entry: api -->
- cb68c26: A loupe model reports the content point its pin holds as `pin`, and `holdPin` puts a pin back on it after the camera has moved.
  
  ```ts
  const held = loupe.pin;     // null while the aim follows
  // … the pin is dragged elsewhere, the camera pans …
  if (held) loupe.holdPin(held);
  ```
  
  <!-- entry: api -->
- 2abc4f5: `createLoupePickAction` builds the eyedropper's `loupe.pick` click on its own, handing `pick` the click's client point.
  
  <!-- entry: api -->
- 1cefbdf: The loupe's eyedropper picks at the point a click or tap lands, with no hover needed before it. `LoupeInputApi.pickAtPointer` is handed that client point.
  
  <!-- entry: fix api -->
- cdaaec6: A loupe can pin its aim to a spot on the canvas, held there as the view pans and zooms.
  
  The ring around a `createLoupe` lens carries a pin: drag it onto the canvas to pin the aim where it drops, drag the
  dashed target circle to move it, drag it back onto the lens or click the pin to let the aim follow the pointer again.
  While the ring shows, a dashed line runs from the pin to its target.
  
  ```ts
  loupe.pinAt({ x, y });          // screen point; held as the world point under it
  loupe.setAimMode('follow');     // or 'pinned', at the aim now
  createLoupe({ ..., aimMode: 'pinned', pinIcon: icon('ui:pin'), camera: api.getView, onAimModeChange });
  ```
  
  `LoupeSurface` takes optional `worldAt` and `pointFor` to hold a pin in content space, and `LoupeModel` gains
  `aimMode`, `setAimMode` and `pinAt`. `useLoupe` passes the canvas's camera, and takes `pinIcon` in its settings and
  `onAimModeChange` in its events.
  
  <!-- entry: new api -->
- cf127d0: `@weasel-js/loupe` exports the reticle and leader geometry its lenses share: `patchAt`, `leaderBetween`, `rimReach`, `outlinesOverlap`, `boxAround`, `centerOf`, and the `LoupeShape` and `LoupeOutline` types.
  
  <!-- entry: api -->
- 7e2494d: New `loupe.toggle` and `loupe.copy` actions show or hide a loupe and copy the color under it.
  
  `createLoupeToggleAction` and `createLoupeCopyAction` build them.
  
  The toggle binds F2 between gestures unless given another key, or none for `null`. The copy takes the clipboard write and a refusal report as inputs, so the package stays free of DOM and UI dependencies. Registry-drawn chrome reads `active` and `enabled` when an action registers, so register a fresh one when the lens shows, hides, or gains or loses a color.
  
  ```ts
  const toggle = createLoupeToggleAction({ shown: () => visible, setShown });
  const copy = createLoupeCopyAction({ color: () => hex, write: copyText, refused: (hex) => toast.warn(`${hex} was not copied`) });
  ```
  
  <!-- entry: api -->

### Patch Changes

- aaffe77: An eyedropper whose sampler throws on a hover clears its color to `null`, as a failed asynchronous read does, and still throws.
  
  <!-- entry: fix -->
- 5afd9f5: A pinned loupe's aim is a point of its own, unchanged when the surface reuses the point its `pointFor` returned.
  
  <!-- entry: fix -->
- 2940eb6: A loupe model copies the points it is aimed and pinned at, so a reused pointer-move point no longer moves the aim.
  
  <!-- entry: fix -->
- 992f2d2: A loupe hidden and shown again reports the color under its aim as soon as it shows, and reports no color while hidden.
  
  <!-- entry: fix -->
- 19a98fb: A loupe's `color` no longer reads its lens' own pixels or a hidden lens: a covered or hidden aim is sampled once it can be seen.
  
  <!-- entry: fix -->
- 53c287a: A captured canvas source no longer warns that nothing calls `capture()` while its canvas has no width or height.
  
  <!-- entry: fix -->
- 69fa8c3: A pin put back with `holdPin` out of the lens' sight takes its color once the lens can see it, on a surface without `subscribeFrame`.
  
  It is sampled on the next call into the model that finds the pin in sight.
  
  <!-- entry: fix -->
- 4ac64a9: A captured canvas source warns that nothing calls `capture()` after two seconds of uncaptured reads, however many readers ask.
  
  <!-- entry: fix -->
- 1895b55: `createLoupeModel` tears down, rather than throwing, when `subscribeFrame` calls back at once and the lens is gone.
  
  <!-- entry: fix -->
- 952535f: A loupe given a factor of `NaN` holds it at `minFactor`, rather than below it.
  
  <!-- entry: fix -->
- 64fb647: `nearestStopIndex` throws a `RangeError` on an empty list of stops, rather than answering index 0 of a list that has none.
  
  <!-- entry: fix -->
- 19a98fb: A loupe's `pick()` at its aim answers `null` while the aim stands under a stationary lens, as `pick(p)` does.
  
  <!-- entry: fix -->
- fbea1a2: A loupe model's `pick` takes nothing while the lens is hidden, rather than sampling what the hidden lens would have magnified.
  
  <!-- entry: fix -->
- 07dd131: `LoupeModel.pick(p)` picks nothing at a point outside the lens's box, rather than sampling a point the lens would show there if it reached.
  
  <!-- entry: fix -->
- a08eeca: A pinned loupe tears itself down on the next hover once its surface reports the lens gone, as every other call does.
  
  <!-- entry: fix -->
- 10fe9de: A loupe model made with `aimMode: 'pinned'` reports the color under its pin from the start, rather than only once something moves the aim.
  
  <!-- entry: fix -->
- 3810607: A canvas source that cannot get a 2D context to read pixels through stops making a new canvas on every `pixel()` call.
  
  <!-- entry: fix -->
- 6027e56: A canvas source reads its canvas's pixels again once the canvas is clean of another origin's image, as after a resize.
  
  <!-- entry: fix -->
- 1a2cc9c: A loupe surface whose `sample` answers with a promise that rejects reports only the loupe's `TypeError`, not also an unhandled rejection.
  
  <!-- entry: fix -->
- 16985b5: A canvas source whose `requestRedraw` throws on `retain()` is left unheld, so the next reader asks for a redraw again.
  
  <!-- entry: fix -->
- 3b77168: A loupe model's `sourceAt` answers the point itself once the surface reports the lens gone, and the model tears down.
  
  <!-- entry: fix -->
- 0270500: `createLoupeModel` throws a `TypeError` on a surface that implements only one of `worldAt` and `pointFor`.
  
  A surface implements both or neither. With only one, the pin was read in the wrong space.
  
  <!-- entry: fix -->
- ab77675: A loupe or eyedropper over a canvas tainted by a cross-origin image reads its colors as `null` rather than throwing.
  
  It warns once.
  
  <!-- entry: fix -->
- 45072c1: A `canvasPixelSource` whose box has no width or height reads no color, so the layer below it is sampled instead.
  
  <!-- entry: fix -->
- Updated dependencies [bc35378]
- Updated dependencies [8397c59]
- Updated dependencies [a7e7688]
- Updated dependencies [046ad24]
- Updated dependencies [88c228a]
- Updated dependencies [811538f]
- Updated dependencies [c485cfe]
- Updated dependencies [86209b8]
- Updated dependencies [235725e]
- Updated dependencies [6a0b9fb]
- Updated dependencies [9e13b92]
- Updated dependencies [dea21a1]
- Updated dependencies [c553274]
- Updated dependencies [b4fe694]
- Updated dependencies [8223ddb]
- Updated dependencies [c0e1cfd]
- Updated dependencies [003e22f]
- Updated dependencies [c0e1cfd]
- Updated dependencies [052fab1]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [3ee2605]
- Updated dependencies [3dc80cc]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [9115654]
- Updated dependencies [6b596e9]
- Updated dependencies [6b596e9]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [bd76124]
- Updated dependencies [baa213e]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [ba8d7c3]
- Updated dependencies [4ca5c5f]
- Updated dependencies [d5cb06c]
- Updated dependencies [5fd2d09]
- Updated dependencies [93eccb6]
- Updated dependencies [4624ff8]
- Updated dependencies [f79f779]
- Updated dependencies [f858800]
- Updated dependencies [b0c456e]
- Updated dependencies [6233580]
- Updated dependencies [2325859]
- Updated dependencies [bb7f5c5]
- Updated dependencies [95f36a7]
- Updated dependencies [26174dc]
- Updated dependencies [bf7a63d]
- Updated dependencies [dab0c2f]
- Updated dependencies [5a9f38a]
- Updated dependencies [168b9ca]
- Updated dependencies [d8a8c4c]
- Updated dependencies [4624ff8]
- Updated dependencies [40de5b4]
- Updated dependencies [e3725d2]
- Updated dependencies [3ee731c]
- Updated dependencies [abfb703]
- Updated dependencies [da33fbb]
- Updated dependencies [b26dcba]
- Updated dependencies [3b3f702]
- Updated dependencies [df11d3a]
- Updated dependencies [59e4f64]
- Updated dependencies [43d0401]
- Updated dependencies [08efae5]
- Updated dependencies [a3f33dd]
- Updated dependencies [2c35445]
- Updated dependencies [e9d6d17]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [0201499]
- Updated dependencies [0201499]
- Updated dependencies [f31c2f6]
- Updated dependencies [ede6285]
- Updated dependencies [6476bac]
- Updated dependencies [3c8bd0a]
- Updated dependencies [c1c5b39]
- Updated dependencies [6568d5f]
- Updated dependencies [ff1e0a6]
- Updated dependencies [c3d6d7a]
- Updated dependencies [eedb0a1]
- Updated dependencies [87895ba]
- Updated dependencies [ecd2f96]
- Updated dependencies [e4e6b02]
- Updated dependencies [19b3165]
- Updated dependencies [56203c4]
- Updated dependencies [ba42c92]
- Updated dependencies [7ed67ce]
- Updated dependencies [4b5e5f8]
- Updated dependencies [130cf9f]
- Updated dependencies [a5daff9]
- Updated dependencies [5fedfa6]
- Updated dependencies [28d1e48]
- Updated dependencies [b4b8a8c]
- Updated dependencies [72f85e3]
- Updated dependencies [baa213e]
- Updated dependencies [b6bfd02]
- Updated dependencies [ff26c2b]
- Updated dependencies [bee2a8d]
- Updated dependencies [691626e]
- Updated dependencies [f0236d6]
- Updated dependencies [5e5440a]
- Updated dependencies [1764394]
- Updated dependencies [47813e7]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [f06144c]
- Updated dependencies [7677c3d]
- Updated dependencies [8109259]
- Updated dependencies [dbd2a72]
- Updated dependencies [e1bf87d]
- Updated dependencies [3bcef0c]
- Updated dependencies [faa0284]
- Updated dependencies [2de1f8c]
- Updated dependencies [3a4da7f]
- Updated dependencies [bd9aef0]
- Updated dependencies [660a027]
- Updated dependencies [94d162d]
- Updated dependencies [2664f99]
- Updated dependencies [a2e9909]
- Updated dependencies [dd90579]
- Updated dependencies [42d6f6c]
- Updated dependencies [12715e0]
- Updated dependencies [2f47363]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [5855bcb]
- Updated dependencies [f64af0e]
- Updated dependencies [5855bcb]
- Updated dependencies [fc36f80]
- Updated dependencies [ea4a417]
- Updated dependencies [116dc39]
- Updated dependencies [89c2a72]
- Updated dependencies [dd17172]
- Updated dependencies [5a6ed70]
- Updated dependencies [3a7a107]
- Updated dependencies [150c07a]
- Updated dependencies [150c07a]
- Updated dependencies [9eeda8b]
- Updated dependencies [6fa569f]
- Updated dependencies [1f12425]
- Updated dependencies [280658c]
- Updated dependencies [a356a62]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [5b98948]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [ea41cab]
- Updated dependencies [a109a56]
- Updated dependencies [3a680c5]
- Updated dependencies [a2ba849]
- Updated dependencies [62f9a26]
- Updated dependencies [71d675e]
- Updated dependencies [8e28a3d]
- Updated dependencies [9c9a951]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [0bbc3ab]
- Updated dependencies [8cdf53b]
- Updated dependencies [2b489d7]
- Updated dependencies [91f9faf]
- Updated dependencies [071ee87]
- Updated dependencies [796cb56]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [c2badc3]
- Updated dependencies [235ff32]
- Updated dependencies [a587725]
- Updated dependencies [c01741c]
- Updated dependencies [f70f267]
- Updated dependencies [e03b4a1]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [b373545]
- Updated dependencies [75756cb]
- Updated dependencies [d5ec4f4]
- Updated dependencies [4ea0095]
- Updated dependencies [36cf150]
- Updated dependencies [6a2f6a7]
- Updated dependencies [a00865d]
- Updated dependencies [f5e8d80]
- Updated dependencies [cc788d9]
- Updated dependencies [22ee757]
- Updated dependencies [16c4db0]
- Updated dependencies [9a50754]
- Updated dependencies [0df3c3e]
- Updated dependencies [c70de5b]
- Updated dependencies [630b687]
- Updated dependencies [4190321]
- Updated dependencies [d75322b]
- Updated dependencies [365bd98]
- Updated dependencies [132d279]
- Updated dependencies [cb9e363]
- Updated dependencies [12edc09]
- Updated dependencies [0c6c5eb]
- Updated dependencies [593bcce]
- Updated dependencies [4ff3e21]
- Updated dependencies [6e58790]
- Updated dependencies [9151c78]
- Updated dependencies [ce220be]
- Updated dependencies [f11afe8]
- Updated dependencies [0330c79]
- Updated dependencies [89bd000]
- Updated dependencies [a422b8c]
- Updated dependencies [80cb16d]
- Updated dependencies [d269522]
- Updated dependencies [d742380]
- Updated dependencies [3419d10]
- Updated dependencies [9122e16]
- Updated dependencies [20fae43]
- Updated dependencies [d9f7690]
- Updated dependencies [90ae00b]
- Updated dependencies [d9b49c7]
- Updated dependencies [97009f1]
- Updated dependencies [97009f1]
- Updated dependencies [e20575a]
- Updated dependencies [3a2f55b]
- Updated dependencies [dd5cc9b]
- Updated dependencies [48c7907]
- Updated dependencies [fb2ce02]
- Updated dependencies [17af6d8]
- Updated dependencies [62c9b15]
- Updated dependencies [b3167a4]
- Updated dependencies [c6fd713]
- Updated dependencies [f2cc6e3]
- Updated dependencies [ea9cd5c]
- Updated dependencies [2e79549]
- Updated dependencies [8ccfc20]
- Updated dependencies [40548d2]
- Updated dependencies [d3d177e]
- Updated dependencies [47c7e5f]
- Updated dependencies [7951359]
- Updated dependencies [98b9e27]
- Updated dependencies [abd6b63]
- Updated dependencies [6ffedb8]
- Updated dependencies [7a13a3c]
- Updated dependencies [9aa5310]
- Updated dependencies [874ca3e]
- Updated dependencies [97009f1]
- Updated dependencies [4ddd970]
- Updated dependencies [2cbe717]
- Updated dependencies [6007b07]
- Updated dependencies [0a81c70]
- Updated dependencies [ef76a81]
- Updated dependencies [6a0e8ae]
- Updated dependencies [6f83f7b]
- Updated dependencies [80aa39b]
- Updated dependencies [585e046]
- Updated dependencies [1b31300]
- Updated dependencies [893ce2b]
- Updated dependencies [5b1e243]
- Updated dependencies [17af6d8]
- Updated dependencies [5f4e454]
- Updated dependencies [788050d]
- Updated dependencies [f91fb61]
- Updated dependencies [90080b7]
- Updated dependencies [df40058]
- Updated dependencies [9599b26]
- Updated dependencies [7ee1344]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [8987fc4]
- Updated dependencies [08971c3]
- Updated dependencies [6dec085]
- Updated dependencies [ce220be]
- Updated dependencies [93015b5]
- Updated dependencies [4d7167b]
- Updated dependencies [c2a38a8]
- Updated dependencies [37770de]
- Updated dependencies [abf0f92]
- Updated dependencies [9dc487b]
- Updated dependencies [b6faff4]
- Updated dependencies [5bbf9d0]
- Updated dependencies [946756f]
- Updated dependencies [a3d393a]
- Updated dependencies [8dd4da4]
- Updated dependencies [41914d5]
- Updated dependencies [7af0a0c]
- Updated dependencies [d269522]
- Updated dependencies [0639dd6]
- Updated dependencies [b15ae98]
- Updated dependencies [c424a2e]
- Updated dependencies [159efeb]
- Updated dependencies [0fc8159]
- Updated dependencies [839e36d]
- Updated dependencies [998a73a]
- Updated dependencies [575592b]
- Updated dependencies [579d213]
- Updated dependencies [19e93ae]
- Updated dependencies [f6f77a9]
- Updated dependencies [8daff61]
- Updated dependencies [a336b58]
- Updated dependencies [4b13bb9]
- Updated dependencies [395d783]
- Updated dependencies [bbb5adc]
- Updated dependencies [393cc0e]
- Updated dependencies [9684040]
- Updated dependencies [78da1db]
- Updated dependencies [e31536e]
- Updated dependencies [78da1db]
- Updated dependencies [5ada1f9]
- Updated dependencies [6dcdc06]
- Updated dependencies [8d428b1]
- Updated dependencies [92912e1]
- Updated dependencies [d16ac70]
- Updated dependencies [0caef9f]
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [290a71a]
- Updated dependencies [1c7c242]
- Updated dependencies [36e6a79]
- Updated dependencies [eca0ef3]
- Updated dependencies [32db8cc]
- Updated dependencies [eca0ef3]
- Updated dependencies [6ed87e1]
- Updated dependencies [4ca3c1d]
- Updated dependencies [a848396]
- Updated dependencies [7aa7bf3]
- Updated dependencies [5f4f934]
- Updated dependencies [31fc236]
- Updated dependencies [00556e4]
- Updated dependencies [45edc9c]
- Updated dependencies [6ed87e1]
- Updated dependencies [64141b1]
- Updated dependencies [31ba52e]
- Updated dependencies [da59512]
- Updated dependencies [3da3bea]
- Updated dependencies [198ebe0]
- Updated dependencies [fe83c8b]
- Updated dependencies [3091697]
- Updated dependencies [3beaf1a]
- Updated dependencies [76886ea]
- Updated dependencies [f904ab1]
- Updated dependencies [be88ae0]
- Updated dependencies [5702f86]
- Updated dependencies [6c51d35]
- Updated dependencies [e691582]
- Updated dependencies [57edf5b]
- Updated dependencies [3d212e7]
- Updated dependencies [f15ef23]
- Updated dependencies [4cfe641]
- Updated dependencies [81851f3]
- Updated dependencies [c576765]
- Updated dependencies [d569941]
- Updated dependencies [2d08c65]
- Updated dependencies [d472122]
- Updated dependencies [34d2ed3]
- Updated dependencies [fea6083]
- Updated dependencies [f06631c]
- Updated dependencies [8fc6ed9]
- Updated dependencies [8d803e8]
- Updated dependencies [eb77a8e]
- Updated dependencies [aebfad7]
- Updated dependencies [8d803e8]
- Updated dependencies [aacc0b5]
- Updated dependencies [8d803e8]
- Updated dependencies [34a3d4f]
- Updated dependencies [8d803e8]
- Updated dependencies [1d070db]
- Updated dependencies [919ef35]
- Updated dependencies [998efdf]
- Updated dependencies [311eef2]
- Updated dependencies [3b20bd6]
- Updated dependencies [68701aa]
- Updated dependencies [f3369ab]
- Updated dependencies [8d7f1f8]
- Updated dependencies [3452541]
- Updated dependencies [f3369ab]
- Updated dependencies [a741c01]
- Updated dependencies [8074684]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [ec933af]
- Updated dependencies [b65b4ac]
- Updated dependencies [91016ed]
- Updated dependencies [32f8ebb]
- Updated dependencies [86f1d48]
- Updated dependencies [13673c3]
- Updated dependencies [b51140d]
- Updated dependencies [67e79b1]
- Updated dependencies [f99789c]
- Updated dependencies [1ddac59]
- Updated dependencies [ec6e979]
- Updated dependencies [37e0fec]
- Updated dependencies [b0115cb]
- Updated dependencies [d4a7cf3]
- Updated dependencies [13cd957]
- Updated dependencies [0c0ed8e]
- Updated dependencies [fb843a6]
- Updated dependencies [77d3208]
- Updated dependencies [7d1e130]
- Updated dependencies [583ef61]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [68bfe52]
- Updated dependencies [0e44845]
- Updated dependencies [9d663b9]
- Updated dependencies [26f8259]
- Updated dependencies [68efa74]
- Updated dependencies [f7e1f23]
- Updated dependencies [6286a4b]
- Updated dependencies [e96fec8]
- Updated dependencies [c1ae300]
- Updated dependencies [b9108ff]
- Updated dependencies [ee8b84b]
- Updated dependencies [d0d0d60]
- Updated dependencies [a54d1a2]
- Updated dependencies [4d7bb30]
- Updated dependencies [d0d0d60]
- Updated dependencies [d0d0d60]
- Updated dependencies [4e22380]
- Updated dependencies [b609d5d]
- Updated dependencies [e4dd209]
- Updated dependencies [d29661c]
- Updated dependencies [15acb02]
- Updated dependencies [bb4ac34]
- Updated dependencies [29c5220]
- Updated dependencies [82c4a6e]
- Updated dependencies [ac85b8a]
- Updated dependencies [a54361b]
- Updated dependencies [e76b71b]
- Updated dependencies [0a4a1a1]
- Updated dependencies [8322259]
- Updated dependencies [d118a8a]
- Updated dependencies [673a617]
- Updated dependencies [c337e60]
- Updated dependencies [8c917fd]
- Updated dependencies [8466b4a]
- Updated dependencies [67ef941]
- Updated dependencies [c429751]
- Updated dependencies [2024225]
- Updated dependencies [9df77fc]
- Updated dependencies [c51f7f7]
- Updated dependencies [6797283]
- Updated dependencies [b44d7f2]
- Updated dependencies [7dfbc56]
- Updated dependencies [3687f34]
- Updated dependencies [9324515]
- Updated dependencies [8ddae34]
- Updated dependencies [4526714]
- Updated dependencies [47d6c8d]
- Updated dependencies [762e90f]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [bfa4453]
- Updated dependencies [a821104]
- Updated dependencies [eff7169]
- Updated dependencies [1ca7274]
- Updated dependencies [eff7169]
- Updated dependencies [eccecda]
- Updated dependencies [7a2a159]
- Updated dependencies [7d7a4c0]
- Updated dependencies [2d1d69c]
- Updated dependencies [0732adb]
- Updated dependencies [8c64aa9]
- Updated dependencies [6314f2e]
- Updated dependencies [d94359d]
- Updated dependencies [d653ba1]
- Updated dependencies [e1ae5cc]
- Updated dependencies [451ae80]
- Updated dependencies [68af064]
- Updated dependencies [6259627]
- Updated dependencies [ca583f3]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [a2205cb]
- Updated dependencies [2869b03]
- Updated dependencies [9c7cbf0]
- Updated dependencies [498a0aa]
- Updated dependencies [3687f34]
- Updated dependencies [efb56ef]
- Updated dependencies [18ad12d]
- Updated dependencies [215a7b5]
- Updated dependencies [2a184a7]
- Updated dependencies [4531393]
- Updated dependencies [2c15b71]
- Updated dependencies [65e2fd0]
- Updated dependencies [02614ac]
- Updated dependencies [48a52dd]
- Updated dependencies [fba4895]
- Updated dependencies [f9d1cf2]
- Updated dependencies [4d081c6]
- Updated dependencies [0e88d3b]
- Updated dependencies [91f5e5f]
- Updated dependencies [b1ecf8f]
- Updated dependencies [e05aee4]
- Updated dependencies [c15e413]
- Updated dependencies [1a44c2c]
- Updated dependencies [8e2970c]
- Updated dependencies [b3b10f0]
- Updated dependencies [d813eee]
- Updated dependencies [fe38ed1]
- Updated dependencies [5bbf26c]
- Updated dependencies [5cbbf01]
- Updated dependencies [46a1b48]
- Updated dependencies [968e030]
- Updated dependencies [9d6399f]
- Updated dependencies [d1dc4fb]
- Updated dependencies [3cc8485]
- Updated dependencies [f13efec]
- Updated dependencies [97eb15e]
- Updated dependencies [24f2bc1]
- Updated dependencies [e41bac6]
- Updated dependencies [78fc979]
- Updated dependencies [25cf048]
- Updated dependencies [e7ed81c]
- Updated dependencies [9c8b2c8]
- Updated dependencies [cd96528]
- Updated dependencies [300a74a]
- Updated dependencies [52b5884]
- Updated dependencies [300a74a]
- Updated dependencies [324c853]
- Updated dependencies [a4bb652]
- Updated dependencies [1a6730a]
- Updated dependencies [64fc9f3]
- Updated dependencies [764ae04]
- Updated dependencies [554d124]
- Updated dependencies [13b7e27]
- Updated dependencies [b80dc7e]
- Updated dependencies [fbd6490]
- Updated dependencies [19d9dc3]
- Updated dependencies [bf54bff]
- Updated dependencies [925e9ec]
- Updated dependencies [4103d3b]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [8224a4a]
- Updated dependencies [c9842f1]
- Updated dependencies [39f28e8]
- Updated dependencies [68af064]
- Updated dependencies [69ce6a3]
- Updated dependencies [a2a53ee]
- Updated dependencies [9ce386e]
- Updated dependencies [28c0879]
- Updated dependencies [2de1f8c]
- Updated dependencies [a6b68f2]
- Updated dependencies [a50281b]
- Updated dependencies [5a55c53]
- Updated dependencies [b45faba]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [b2ac409]
- Updated dependencies [423212d]
- Updated dependencies [9907122]
- Updated dependencies [eba19a9]
- Updated dependencies [6e1ed1e]
- Updated dependencies [b5d0371]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [e47d83a]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [a463da7]
- Updated dependencies [a7d6443]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [b8a10b7]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [68fc045]
- Updated dependencies [a42186a]
- Updated dependencies [2ff43ac]
- Updated dependencies [63de226]
- Updated dependencies [7aacd24]
- Updated dependencies [14ed520]
- Updated dependencies [2585044]
- Updated dependencies [d9988e1]
- Updated dependencies [99abd16]
- Updated dependencies [dc4bf36]
- Updated dependencies [985a9d3]
- Updated dependencies [83dcc78]
- Updated dependencies [d8bbd06]
- Updated dependencies [3c96ddd]
- Updated dependencies [7bbfee4]
- Updated dependencies [9907122]
- Updated dependencies [9f7c1e9]
- Updated dependencies [4cae1e4]
- Updated dependencies [dd17172]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [68fc045]
- Updated dependencies [5df1c40]
- Updated dependencies [7a49c76]
- Updated dependencies [2b6af27]
- Updated dependencies [ef684e9]
- Updated dependencies [2b6af27]
- Updated dependencies [786cd8f]
- Updated dependencies [c2ec8fd]
- Updated dependencies [a2dc5d1]
- Updated dependencies [d5d3e3f]
- Updated dependencies [121acbe]
- Updated dependencies [4177e96]
- Updated dependencies [8004e60]
- Updated dependencies [5a2097d]
- Updated dependencies [7c7d350]
- Updated dependencies [dd9359b]
- Updated dependencies [769f807]
- Updated dependencies [2996c33]
- Updated dependencies [47cccb4]
- Updated dependencies [8004e60]
- Updated dependencies [a76a632]
- Updated dependencies [69fd765]
- Updated dependencies [4009610]
- Updated dependencies [a300dc5]
- Updated dependencies [dbba793]
- Updated dependencies [085fca5]
- Updated dependencies [7ed9659]
- Updated dependencies [fe31692]
- Updated dependencies [7e7be98]
- Updated dependencies [c3231e3]
- Updated dependencies [f1a31e9]
- Updated dependencies [a725bbc]
- Updated dependencies [f46b9a1]
- Updated dependencies [882a157]
- Updated dependencies [ce2eb22]
- Updated dependencies [cee0202]
- Updated dependencies [1a3c3ab]
- Updated dependencies [a4dbbae]
- Updated dependencies [73dc93e]
- Updated dependencies [eb6aab2]
- Updated dependencies [0bd315e]
- Updated dependencies [caf119c]
- Updated dependencies [55053f9]
- Updated dependencies [99b792a]
- Updated dependencies [4d8fde3]
- Updated dependencies [bf9bc92]
- Updated dependencies [1c68158]
- Updated dependencies [886559a]
- Updated dependencies [faed744]
- Updated dependencies [897383e]
- Updated dependencies [b6a597a]
- Updated dependencies [967f70e]
- Updated dependencies [25aa636]
- Updated dependencies [4f8e84b]
- Updated dependencies [2a9686c]
- Updated dependencies [3999f17]
- Updated dependencies [c926fcc]
- Updated dependencies [7545bdd]
- Updated dependencies [dfb93af]
- Updated dependencies [828e4a8]
- Updated dependencies [e5a32c3]
- Updated dependencies [60129bf]
- Updated dependencies [1fd1e33]
- Updated dependencies [300a5dd]
- Updated dependencies [3e18794]
- Updated dependencies [3bec5a3]
- Updated dependencies [c78ef51]
- Updated dependencies [bb8349d]
- Updated dependencies [4645640]
- Updated dependencies [6baef1e]
- Updated dependencies [e587dbb]
- Updated dependencies [f158d03]
- Updated dependencies [3540ff5]
- Updated dependencies [d839555]
- Updated dependencies [6de0b1b]
- Updated dependencies [7615d58]
- Updated dependencies [8e5121b]
- Updated dependencies [9e36002]
- Updated dependencies [730f8d6]
- Updated dependencies [eb3b256]
- Updated dependencies [81cc6ec]
- Updated dependencies [3ac5327]
- Updated dependencies [a725bbc]
- Updated dependencies [d723079]
- Updated dependencies [90ebe52]
- Updated dependencies [b30de45]
- Updated dependencies [859db6c]
- Updated dependencies [2083702]
- Updated dependencies [42c4272]
- Updated dependencies [97bb8dc]
- Updated dependencies [cfdcc27]
- Updated dependencies [3a87847]
- Updated dependencies [b51c044]
- Updated dependencies [0dc563f]
- Updated dependencies [9233f02]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [018275c]
- Updated dependencies [34fdea2]
- Updated dependencies [d0600f9]
- Updated dependencies [91016ed]
- Updated dependencies [ddbbc6c]
- Updated dependencies [53a50e8]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [9e33ab3]
- Updated dependencies [435e9be]
- Updated dependencies [635fab5]
- Updated dependencies [435e9be]
- Updated dependencies [9cda601]
- Updated dependencies [890a9ce]
- Updated dependencies [dc5b60e]
- Updated dependencies [5af3ebd]
- Updated dependencies [2354abf]
- Updated dependencies [6138ebb]
- Updated dependencies [1691d92]
- Updated dependencies [2e15f9e]
- Updated dependencies [4e41816]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [81c3e8c]
- Updated dependencies [ecbdeae]
- Updated dependencies [81c3e8c]
- Updated dependencies [b786ceb]
- Updated dependencies [f23162a]
- Updated dependencies [a94c7c6]
- Updated dependencies [b16f1ac]
- Updated dependencies [721708a]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [6c45542]
- Updated dependencies [cb66fe9]
- Updated dependencies [e516fc9]
- Updated dependencies [391c11a]
- Updated dependencies [391c11a]
- Updated dependencies [56f739d]
- Updated dependencies [2794d43]
- Updated dependencies [f6c97c9]
- Updated dependencies [54d4d2c]
- Updated dependencies [0b941b2]
- Updated dependencies [753effe]
- Updated dependencies [753effe]
- Updated dependencies [008fc88]
- Updated dependencies [dcc91d2]
- Updated dependencies [3adb100]
- Updated dependencies [e8ae8fa]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [2ef66a2]
- Updated dependencies [6332b27]
- Updated dependencies [104c24c]
- Updated dependencies [4db8edd]
- Updated dependencies [76b3a72]
- Updated dependencies [eb775f3]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [7b6884b]
- Updated dependencies [ebf5c71]
- Updated dependencies [429d8d3]
- Updated dependencies [c4d08dc]
- Updated dependencies [210db8e]
- Updated dependencies [1e86629]
- Updated dependencies [1138cd0]
- Updated dependencies [92f7d3a]
- Updated dependencies [63084a6]
- Updated dependencies [8a87d65]
- Updated dependencies [71368f9]
- Updated dependencies [b33dbce]
- Updated dependencies [86017db]
- Updated dependencies [7002258]
- Updated dependencies [f19d22b]
- Updated dependencies [cc55030]
- Updated dependencies [9af578f]
- Updated dependencies [9184474]
- Updated dependencies [8d4393f]
- Updated dependencies [a9a2cd3]
- Updated dependencies [a4ef8eb]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [17fd22d]
- Updated dependencies [30f662d]
- Updated dependencies [7a181ff]
- Updated dependencies [fb239e0]
- Updated dependencies [51f9995]
- Updated dependencies [35d7c1c]
- Updated dependencies [207ec06]
- Updated dependencies [b89f426]
- Updated dependencies [efbbdf7]
- Updated dependencies [97715e0]
- Updated dependencies [a65b5de]
- Updated dependencies [1672e93]
- Updated dependencies [3a50c17]
- Updated dependencies [8c42317]
- Updated dependencies [bcfcf1a]
- Updated dependencies [d0474b9]
- Updated dependencies [ee75f77]
- Updated dependencies [7eaeb27]
- Updated dependencies [c0e22dc]
- Updated dependencies [20ed1ed]
- Updated dependencies [32918d6]
- Updated dependencies [457fe08]
- Updated dependencies [37611c6]
- Updated dependencies [fec653d]
- Updated dependencies [9dda4e6]
- Updated dependencies [224b810]
- Updated dependencies [ba69d7a]
- Updated dependencies [aa23550]
- Updated dependencies [3879545]
- Updated dependencies [b7c23ea]
- Updated dependencies [ceab712]
- Updated dependencies [7f9ec2e]
- Updated dependencies [578bcc3]
- Updated dependencies [f9750c5]
- Updated dependencies [a0073bc]
- Updated dependencies [05cd613]
- Updated dependencies [65b4f74]
- Updated dependencies [d12d728]
- Updated dependencies [7fc071c]
- Updated dependencies [e71c820]
- Updated dependencies [e71c820]
- Updated dependencies [78b7bc7]
- Updated dependencies [2fb5067]
- Updated dependencies [cbec47a]
- Updated dependencies [365c2b0]
- Updated dependencies [3affb43]
- Updated dependencies [068921e]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [cb1d041]
- Updated dependencies [f8191a3]
- Updated dependencies [ed60de1]
- Updated dependencies [ed60de1]
- Updated dependencies [19d0920]
- Updated dependencies [fc85057]
- Updated dependencies [89127ff]
- Updated dependencies [df85dec]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [da9ed90]
- Updated dependencies [aeb8e1e]
- Updated dependencies [1d6ba03]
- Updated dependencies [c4c15dc]
- Updated dependencies [39c59b7]
- Updated dependencies [8a2a494]
- Updated dependencies [5330101]
- Updated dependencies [d52f8e7]
- Updated dependencies [ac38920]
- Updated dependencies [5186e6c]
- Updated dependencies [afaeb50]
- Updated dependencies [1d86910]
- Updated dependencies [e974e91]
- Updated dependencies [eb8dfc6]
- Updated dependencies [c0555ee]
- Updated dependencies [9314f28]
- Updated dependencies [a690072]
- Updated dependencies [f96575a]
- Updated dependencies [aefed28]
- Updated dependencies [94ae1eb]
- Updated dependencies [94ae1eb]
- Updated dependencies [44c1fb9]
- Updated dependencies [a44ebc0]
- Updated dependencies [94ae1eb]
- Updated dependencies [c5e140e]
- Updated dependencies [7adef30]
- Updated dependencies [dc13755]
- Updated dependencies [b50d549]
- Updated dependencies [6f70a51]
- Updated dependencies [b891245]
- Updated dependencies [a26a66b]
- Updated dependencies [b065d6f]
  - @weasel-js/routing@2.1.0
  - @weasel-js/geom@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- 6205afe: `LoupeRect` is geom's `Rect`: a lens' rectangle names its size `width` and `height`.
  
  ```ts
  // before
  const lens: LoupeRect = { x: 0, y: 0, w: 192, h: 192 };
  // after
  const lens: LoupeRect = { x: 0, y: 0, width: 192, height: 192 };
  ```
  
  <!-- entry: breaking api -->
- 6559075: `SourceBox` is gone from `@weasel-js/loupe` and `@weasel-js/labkit/loupe`; a canvas source's `box` is geom's `Rect`, the same `x`, `y`, `width`, `height`.
  
  ```ts
  // before
  import type { SourceBox } from '@weasel-js/loupe';
  // after
  import type { Rect } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking api -->
- be6f965: `WHEEL_RATE` is `LOUPE_WHEEL_RATE`, named for the loupe whose magnification it steps.
  
  ```ts
  // before
  import { WHEEL_RATE } from '@weasel-js/loupe';
  // after
  import { LOUPE_WHEEL_RATE } from '@weasel-js/loupe';
  ```
  
  <!-- entry: breaking api -->
- 0362193: Bindings and triggers of the plugin packages' actions that read params are checked against their `ActionParamSchema` entries.
  
  Each package merges its entries into routing's schema from its own `actionParamSchema.ts`: the diagram's label, waypoint, lane, container-title, off-page, rename-group, and sequence actions; `hud.press`, `hud.release`, `hud.doubleClick`, `hud.contextMenu`, `hud.longPress`, and `hud.wheel`; `loupe.aim` and `loupe.magnify`; `minimap.center` and `minimap.zoom`; `bone.pick`, `weight.paint`, and `weight.click`; `lab.zoom`, `camera.tap`, and `loupe.follow`; `loupe.compare.with` and `loupe.compare.dpr`; and `camera.dolly`. New exported types: diagram's `DrawMessageParams` and `WrapFragmentParams`, `HudPointParams`, `HudWheelParams`, `LoupeAimParams`, `MinimapZoomParams`, `WeightBrushParams`, `LabZoomParams`, `DollyParams`, guides' `DistanceReadoutParams`, and forge's `ForgeCompareParams` and `ForgeComparison` from `@weasel-js/forge/shell`.
  
  This is breaking for code that passes one of these ids params its entry does not declare: that is now a type error. `useDocClipboard`'s `commands.paste.keys` takes `clipboard.paste`'s params. The diagram's `*ScratchOf` readers take the hit as `unknown`.
  
  <!-- entry: breaking api -->

### Patch Changes

- 4f264d0: Values held between two bounds go through geom's `clamp` and `clamp01` rather than local copies.
  
  A loupe whose `minFactor` is above its `maxFactor` now settles on the low bound, as `clamp` does, where it settled on the high one.
  
  <!-- entry: rank=-5 behavior -->
- 250660c: An eyedropper whose latest hover's read fails settles `color` on `null`, not the previous point's color.
  
  `onColorChange` reports the `null`.
  
  <!-- entry: fix -->
- ca88052: A loupe model starts at its `factor` clamped to `minFactor` and `maxFactor`, as `setFactor` clamps.
  
  A stored factor outside the range no longer makes the first zoom in jump the other way.
  
  <!-- entry: fix -->
- f4c19d4: A loupe model tears itself down on any call or landed frame once its surface reports the lens gone.
  
  <!-- entry: fix -->
- 2f920b2: `canvasPixelSource` scales a point to the frame it reads, so a canvas resized since its capture reads right.
  
  <!-- entry: fix -->
- 5f5b06c: A captured `CanvasSource` captured at zero size answers no frame, rather than its last copy.
  
  Its frame subscribers hear of it.
  
  <!-- entry: fix -->
- 547e39b: A captured `CanvasSource` answers no frame once its last reader releases it, and warns when read unheld.
  
  A sampler reading a captured source through `canvasPixelSource` holds it with `retain()` for as long as it reads.
  
  <!-- entry: fix behavior -->
- 6585e6c: A loupe model throws a `TypeError` when its surface's `sample` answers with a promise.
  
  An asynchronous sampler, one with a WebGPU readback in its stack, goes to `createEyedropperModel` alone; a loupe's surface samples with one that answers at once.
  
  <!-- entry: fix behavior -->
- Updated dependencies [5099ca3]
- Updated dependencies [e5f53c6]
- Updated dependencies [617fd6c]
- Updated dependencies [03c5f2f]
- Updated dependencies [cd84e27]
- Updated dependencies [8d7296a]
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [7f25db9]
- Updated dependencies [2c2ab71]
- Updated dependencies [e72e26a]
- Updated dependencies [0090147]
- Updated dependencies [643c699]
- Updated dependencies [f4d8b83]
- Updated dependencies [4fb8cbf]
- Updated dependencies [4a642f5]
- Updated dependencies [9249b26]
- Updated dependencies [97f1f86]
- Updated dependencies [7199e23]
- Updated dependencies [88f90f5]
- Updated dependencies [df7ba95]
- Updated dependencies [da5f6da]
- Updated dependencies [ec44e4c]
- Updated dependencies [840a01b]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [29d293c]
- Updated dependencies [6cef61c]
- Updated dependencies [fcc5602]
- Updated dependencies [c3da788]
- Updated dependencies [ab7f613]
- Updated dependencies [5477214]
- Updated dependencies [ece64a6]
- Updated dependencies [fcc5602]
- Updated dependencies [bfc26b4]
- Updated dependencies [53ba27c]
- Updated dependencies [de462a6]
- Updated dependencies [03c5f2f]
- Updated dependencies [47fa777]
- Updated dependencies [8d7296a]
- Updated dependencies [3833307]
- Updated dependencies [2729716]
- Updated dependencies [966b087]
- Updated dependencies [2f56e64]
- Updated dependencies [85fd57d]
- Updated dependencies [0046729]
- Updated dependencies [711be7d]
- Updated dependencies [fcc5602]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [95ca540]
- Updated dependencies [180ec74]
- Updated dependencies [36dac61]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [cbd9a26]
- Updated dependencies [c3da9af]
- Updated dependencies [8c2d558]
- Updated dependencies [af85c85]
- Updated dependencies [6a9cd12]
- Updated dependencies [af85c85]
- Updated dependencies [5d79d0e]
- Updated dependencies [43e65cf]
- Updated dependencies [e280844]
- Updated dependencies [f889447]
- Updated dependencies [b9a8c62]
- Updated dependencies [a3caa9d]
- Updated dependencies [1dc92ce]
- Updated dependencies [ced5841]
- Updated dependencies [4949266]
- Updated dependencies [9f6da2d]
- Updated dependencies [15a78d8]
- Updated dependencies [f54c013]
- Updated dependencies [2acda2a]
- Updated dependencies [1cc8fea]
- Updated dependencies [3588b89]
- Updated dependencies [9a45d4a]
- Updated dependencies [4f2ce5c]
- Updated dependencies [4e54b4e]
- Updated dependencies [2b26641]
- Updated dependencies [eec8a23]
- Updated dependencies [353033f]
- Updated dependencies [27f0928]
- Updated dependencies [a3f0833]
- Updated dependencies [0157b15]
- Updated dependencies [4f35254]
- Updated dependencies [0118cd0]
- Updated dependencies [70213a5]
- Updated dependencies [4f9848f]
- Updated dependencies [4c0bb1b]
- Updated dependencies [4dff167]
- Updated dependencies [514f6ad]
- Updated dependencies [d455bd2]
- Updated dependencies [11c9e5f]
- Updated dependencies [241446a]
- Updated dependencies [81cc3f8]
- Updated dependencies [e0a11e4]
- Updated dependencies [e280844]
- Updated dependencies [a7fd87a]
- Updated dependencies [0f0c7e5]
- Updated dependencies [ce89e1f]
- Updated dependencies [c4d419b]
- Updated dependencies [da7dd2e]
- Updated dependencies [8cbcaf4]
- Updated dependencies [2d649c0]
- Updated dependencies [5b84935]
- Updated dependencies [02900a7]
- Updated dependencies [308226e]
- Updated dependencies [b2ecf6d]
- Updated dependencies [8af195e]
- Updated dependencies [7459739]
- Updated dependencies [5d43ec9]
- Updated dependencies [57af464]
- Updated dependencies [a947127]
- Updated dependencies [7e5b389]
- Updated dependencies [95bd84c]
- Updated dependencies [2338cee]
- Updated dependencies [3a1bfaa]
- Updated dependencies [6416860]
- Updated dependencies [0aa5132]
- Updated dependencies [7ba3e69]
- Updated dependencies [8882b53]
- Updated dependencies [e7561c7]
- Updated dependencies [76c5562]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [e6871f1]
- Updated dependencies [daf6f2e]
- Updated dependencies [595b596]
- Updated dependencies [7e5b389]
- Updated dependencies [7e5b389]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [7863d23]
- Updated dependencies [6b7317b]
- Updated dependencies [181fbb3]
- Updated dependencies [24fe665]
- Updated dependencies [082dd1d]
- Updated dependencies [79bd6cc]
- Updated dependencies [de8f61d]
- Updated dependencies [b54ab5f]
- Updated dependencies [3c8e227]
- Updated dependencies [ec23b4e]
- Updated dependencies [de8f61d]
- Updated dependencies [44148c3]
- Updated dependencies [e72e26a]
- Updated dependencies [b9f3a12]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [1ba9061]
- Updated dependencies [dc710e2]
- Updated dependencies [fa288ff]
- Updated dependencies [02087eb]
- Updated dependencies [adb1290]
- Updated dependencies [3f575e2]
- Updated dependencies [9a3e262]
- Updated dependencies [b750660]
- Updated dependencies [fa5c2d9]
- Updated dependencies [4810ef4]
- Updated dependencies [4bda721]
- Updated dependencies [b98bad7]
- Updated dependencies [0d377ec]
- Updated dependencies [435c248]
- Updated dependencies [e1e7241]
- Updated dependencies [977164c]
- Updated dependencies [9aed377]
- Updated dependencies [c491f93]
- Updated dependencies [aadb086]
- Updated dependencies [09f0c86]
- Updated dependencies [d11dc30]
- Updated dependencies [5ad7bc0]
- Updated dependencies [481218b]
- Updated dependencies [f8172cf]
- Updated dependencies [e5395a6]
- Updated dependencies [cd7ffdb]
- Updated dependencies [8ced7e2]
- Updated dependencies [5ed6215]
- Updated dependencies [9cacd4b]
- Updated dependencies [f95e342]
- Updated dependencies [d6ba47e]
- Updated dependencies [fcc5602]
- Updated dependencies [fcc5602]
- Updated dependencies [880cbbf]
- Updated dependencies [2932eb2]
- Updated dependencies [c1a3072]
- Updated dependencies [968362b]
- Updated dependencies [f4bfab5]
- Updated dependencies [e6c888e]
- Updated dependencies [fcc5602]
- Updated dependencies [3cf6a17]
- Updated dependencies [56089ae]
- Updated dependencies [d7de41f]
- Updated dependencies [f544aeb]
- Updated dependencies [4f2d1e0]
- Updated dependencies [ece64a6]
- Updated dependencies [9c507b5]
- Updated dependencies [9c507b5]
- Updated dependencies [ff4504e]
- Updated dependencies [58f9d2e]
- Updated dependencies [c67bcfa]
- Updated dependencies [f04bbbc]
- Updated dependencies [0f60e3d]
- Updated dependencies [5124d5a]
- Updated dependencies [7645aaa]
- Updated dependencies [0f60e3d]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [70076bc]
- Updated dependencies [f41f7ed]
- Updated dependencies [4c8749c]
- Updated dependencies [6a9a3dc]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [dd5a540]
- Updated dependencies [4a4d7c9]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [8602bbc]
- Updated dependencies [6fcc7aa]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [56fda8d]
- Updated dependencies [e04e543]
- Updated dependencies [f88d616]
- Updated dependencies [1c2c1ac]
- Updated dependencies [1d8e163]
- Updated dependencies [e08d172]
- Updated dependencies [429e80c]
- Updated dependencies [b425d50]
- Updated dependencies [d962a91]
- Updated dependencies [46ec294]
- Updated dependencies [17d184b]
- Updated dependencies [19387a6]
- Updated dependencies [cabffe5]
- Updated dependencies [f92300d]
- Updated dependencies [07f5db2]
- Updated dependencies [16eca51]
- Updated dependencies [08512ea]
- Updated dependencies [e0bea5a]
- Updated dependencies [82f3868]
- Updated dependencies [6c1ea88]
- Updated dependencies [83ad38f]
- Updated dependencies [82e481d]
- Updated dependencies [87a8b06]
- Updated dependencies [bfc26b4]
- Updated dependencies [d569abf]
- Updated dependencies [36a20d4]
- Updated dependencies [410ba5e]
- Updated dependencies [4e4ddb5]
- Updated dependencies [9d459cd]
- Updated dependencies [76ca845]
- Updated dependencies [002ff57]
- Updated dependencies [31dd479]
- Updated dependencies [7a7ea82]
- Updated dependencies [97cce9d]
- Updated dependencies [9521334]
- Updated dependencies [0177219]
- Updated dependencies [6a9b37e]
- Updated dependencies [12cfcfc]
- Updated dependencies [415e5b8]
- Updated dependencies [e68cb62]
- Updated dependencies [0ee2887]
- Updated dependencies [767af8a]
- Updated dependencies [fb702eb]
- Updated dependencies [c11f37e]
- Updated dependencies [e39dbc5]
- Updated dependencies [98d2f9a]
- Updated dependencies [cf2ad81]
- Updated dependencies [7e90922]
- Updated dependencies [1a9548b]
- Updated dependencies [27704ec]
- Updated dependencies [60c082d]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [67cb364]
- Updated dependencies [f9427e6]
- Updated dependencies [02f9570]
- Updated dependencies [dd7e196]
- Updated dependencies [8ec6662]
- Updated dependencies [7a75fd1]
- Updated dependencies [e063817]
- Updated dependencies [b2d7ddb]
- Updated dependencies [87d7436]
- Updated dependencies [ae7d97c]
- Updated dependencies [95ca540]
- Updated dependencies [8d7296a]
- Updated dependencies [1f05956]
- Updated dependencies [a8efdf5]
- Updated dependencies [774e9cc]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [a0d7dfc]
- Updated dependencies [7d77794]
- Updated dependencies [0d977b8]
- Updated dependencies [41f0773]
- Updated dependencies [0c18df0]
- Updated dependencies [475c725]
- Updated dependencies [12816b7]
- Updated dependencies [abdc064]
- Updated dependencies [aec0cec]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/routing@2.0.0
  - @weasel-js/geom@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/paint@2.0.0

## 1.19.1

### Minor Changes

- 403fd51: The loupe's actions (`createLoupeActions`, `LoupeInputApi` and their ids) are imported from `@weasel-js/loupe`, not `@weasel-js/labkit`.
  
  `@weasel-js/loupe` also exports `createLoupeAimActions` (just `loupe.aim` and `loupe.leave`), `LoupeAimInput`, the `LOUPE_AIM_ID`, `LOUPE_LEAVE_ID` and `LOUPE_PICK_ID` ids, and `WHEEL_RATE`. `LoupeInputApi.aimAt` is handed a third argument, `held`, true while a button is down.
  
  ```ts
  // before
  import { createLoupeActions, type LoupeInputApi } from '@weasel-js/labkit/loupe';
  // after
  import { createLoupeActions, type LoupeInputApi } from '@weasel-js/loupe';
  ```
  
  <!-- entry: breaking api -->

### Patch Changes

- Updated dependencies [d3a8b36]
- Updated dependencies [3fdf6ae]
- Updated dependencies [71c3f85]
- Updated dependencies [770768b]
- Updated dependencies [8cd600b]
- Updated dependencies [1691dec]
- Updated dependencies [b62d643]
- Updated dependencies [ce1f1a7]
- Updated dependencies [8562ebe]
- Updated dependencies [25e3464]
- Updated dependencies [687501a]
- Updated dependencies [ca3a89a]
- Updated dependencies [4ff8a4b]
- Updated dependencies [2de6b88]
- Updated dependencies [687501a]
- Updated dependencies [9db6c05]
- Updated dependencies [42f5a79]
- Updated dependencies [72e6d28]
- Updated dependencies [6289e51]
  - @weasel-js/routing@1.19.1
  - @weasel-js/geom@1.19.1
  - @weasel-js/paint@1.19.1
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- f94df0d: `placeBand` gives a factor of at least `ZOOM_FLOOR` on a host with no room for the band, and never a lens larger than the host.
  
  <!-- entry: fix -->
- b1309b2: The loupe model's `setFactor` no longer asks the surface to redraw when the clamped factor is the one it already has.
  
  <!-- entry: rank=-5 perf -->
- Updated dependencies [aaeec8d]
- Updated dependencies [65ee9a0]
- Updated dependencies [8c4c266]
- Updated dependencies [6ae419d]
- Updated dependencies [f8a6830]
- Updated dependencies [9ec70fe]
- Updated dependencies [d09a6c1]
- Updated dependencies [42e088a]
- Updated dependencies [214a57e]
- Updated dependencies [8a41dc2]
- Updated dependencies [433a5ad]
- Updated dependencies [b1309b2]
- Updated dependencies [01e5634]
- Updated dependencies [4ecaf12]
- Updated dependencies [3ed07dc]
- Updated dependencies [25b09cf]
- Updated dependencies [867f10c]
- Updated dependencies [d5a83f9]
- Updated dependencies [799636f]
- Updated dependencies [c09afdf]
- Updated dependencies [e36ca03]
- Updated dependencies [d83feb6]
- Updated dependencies [337b676]
- Updated dependencies [c2465cd]
- Updated dependencies [458e1c2]
- Updated dependencies [dd13518]
- Updated dependencies [b62813d]
- Updated dependencies [f68d93b]
- Updated dependencies [6321d2a]
- Updated dependencies [b1309b2]
- Updated dependencies [7a7c2ef]
- Updated dependencies [f718790]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [f0c159d]
- Updated dependencies [886642a]
- Updated dependencies [b1309b2]
- Updated dependencies [eaff448]
- Updated dependencies [b1309b2]
  - @weasel-js/geom@1.19.0
  - @weasel-js/paint@1.19.0
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- Updated dependencies [30dd2dc]
- Updated dependencies [b188aea]
- Updated dependencies [07205dd]
  - @weasel-js/paint@1.18.2
  - @weasel-js/registry@1.18.2
  - @weasel-js/geom@1.18.2

## 1.18.1

### Patch Changes

- 21957cc: Fixes from a bug audit of the storage, loupe, P-touch, hud and labkit packages.
  
  - `createIndexedDbAdapter` now creates its `store` in a database that already exists without it, by upgrading the database one version, so two adapters can keep separate stores in one database (the default `'weasel'` included). It also opens a database some other code has taken past version 1, which used to fail with a `VersionError` and leave every read and write rejected. The upgrade waits, as any IndexedDB upgrade does, until other connections to the database close; this adapter's own connections close for it.
  - A captured `CanvasSource` read after its canvas grew answers `null` for a point past the last captured frame, instead of the pixel the previous read left behind.
  - `writeLbx` and `sceneToLbx` place `lbxObjects` inside a rect clip whose width or height is negative, which they used to skip as cut by the clip.
  - A loupe aimed where nothing is drawn now reports no color: `color` becomes `null` and `onColorChange` is called with `null`, where it used to keep showing the last color it read. Its readout then matches what an eyedropper click there takes, which is nothing. Breaking for TypeScript callers: `onColorChange` is typed `(hex: string | null) => void` on `createLoupeModel`, hud's `createLoupe` and `LoupeEvents`, and labkit's loupe options, so a handler typed for `string` alone needs widening.
- @weasel-js/geom@1.18.1
  - @weasel-js/paint@1.18.1
  - @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

- 7e83b0f: A wallpaper whose extent leaves its center out now draws its cell's copies about the original, as its guide and its edit symmetries already assumed. `useSimulation`'s docs say which options it reads only at mount, and the loupe model's docs spell color the US way.
- 2455bb4: An eyedropper that samples exactly, as the loupe's complement.
  
  `@weasel-js/loupe`: `createSampler` reads an ordered stack of pixel sources and composites translucent
  layers source-over to the color a viewer sees, answering with a promise when a source does.
  `createEyedropperModel` sits beside `createLoupeModel`: `hover`, `pick` and `color`, and given a loupe,
  `hover` aims it. Breaking: `pixelHex` and `sourcePixel` are gone, folded into the sampler
  (`canvasPixelSource`, and `rgbaHex` in `@weasel-js/paint`), and `CanvasSource.sample` is now `pixel`,
  answering RGBA bytes rather than a hex.
  
  `@weasel-js/core`: a `colorAt` dep (screen point to color), which `<SceneCanvas>` sources by redrawing
  its document layers offscreen around the point — never the selection handles or other chrome over
  them. `sampleLayers` names those layers. `useEyedropperTool` samples pixels through it when given no
  `colorOf`, which is now optional. The canvas readback hud's loupe used (`createCanvasReader`,
  `readGl`, `regionOnCanvas`, `regionAround`) moves to core, beside `createLayerSampler`,
  `planLayerSample` and `RasterSession.renderCommands`.
  
  `@weasel-js/hud`: `createLoupe` in vector mode with a `source` reports the color of those layers, not
  the presented canvas.
  
  `@weasel-js/labkit`: `sampleStack` is replaced by `stackSources` over the engine sampler, which reads
  WebGL layers and composites translucent ones. A trial offers an Eyedropper toggle beside its loupe
  toggle, and one readout of the color picked whose press copies it.
- Updated dependencies [fe6a382]
- Updated dependencies [b7ef242]
- Updated dependencies [206b78d]
- Updated dependencies [a78c393]
- Updated dependencies [cfe8a8a]
- Updated dependencies [b93c1dd]
- Updated dependencies [d83476e]
- Updated dependencies [89b2c65]
- Updated dependencies [1e0adbb]
- Updated dependencies [2455bb4]
  - @weasel-js/paint@1.18.0
  - @weasel-js/geom@1.18.0
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- Updated dependencies [13c6f66]
  - @weasel-js/geom@1.17.3
  - @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- fd664e3: A canvas source's `sample` answers `null` for a point whose x or y is NaN. Such a point passed the off-canvas check, and a browser skips a `drawImage` given a NaN rect, so the sample reported whatever pixel the previous one had read.
- Updated dependencies [dd926dc]
- Updated dependencies [90024bc]
  - @weasel-js/geom@1.17.2
  - @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/geom@1.17.1
  - @weasel-js/registry@1.17.1

## 1.17.0

### Patch Changes

- aedd380: `pixelHex` turns an RGBA pixel's bytes into the `#rrggbb` a loupe reports, or `null` for a fully transparent one. A canvas source and the HUD loupe both report colors through it, where each had its own copy.
- Updated dependencies [6539d70]
- Updated dependencies [b497b07]
- Updated dependencies [75ef6d9]
- Updated dependencies [12e9c39]
- Updated dependencies [9d25103]
- Updated dependencies [3b08834]
- Updated dependencies [ceff0c3]
- Updated dependencies [454e8e1]
  - @weasel-js/geom@1.17.0
  - @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- Updated dependencies [944faa2]
- Updated dependencies [847875c]
  - @weasel-js/geom@1.16.2
  - @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- Updated dependencies [3afef45]
- Updated dependencies [5a2e82a]
- Updated dependencies [25a1ff7]
  - @weasel-js/geom@1.16.1
  - @weasel-js/registry@1.16.1

## 1.16.0

### Patch Changes

- Updated dependencies [63056ee]
- Updated dependencies [f9cfd00]
  - @weasel-js/geom@1.16.0
  - @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- Updated dependencies [c6edab2]
- Updated dependencies [a4138b6]
- Updated dependencies [5a0375b]
- Updated dependencies [f1906a8]
- Updated dependencies [5f6111b]
  - @weasel-js/geom@1.15.2
  - @weasel-js/registry@1.15.2

## 1.15.1

### Patch Changes

- Updated dependencies [2992b55]
  - @weasel-js/geom@1.15.1
  - @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- Updated dependencies [b7d362d]
- Updated dependencies [a95d3a4]
- Updated dependencies [30bf607]
- Updated dependencies [48b6c4c]
- Updated dependencies [fce0494]
  - @weasel-js/geom@1.15.0
  - @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- Updated dependencies [4bba14d]
  - @weasel-js/registry@1.14.2
  - @weasel-js/geom@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/geom@1.14.1
  - @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

- Updated dependencies [e974dba]
- Updated dependencies [30582cb]
- Updated dependencies [2999820]
- Updated dependencies [6d5f7c2]
- Updated dependencies [14f8583]
- Updated dependencies [783756a]
- Updated dependencies [e7fca17]
- Updated dependencies [a58fb4f]
- Updated dependencies [8e6ed97]
- Updated dependencies [6b1b532]
- Updated dependencies [9ef7751]
- Updated dependencies [2e4943e]
- Updated dependencies [8e2c8c8]
- Updated dependencies [0fc0e50]
- Updated dependencies [dc6f83a]
- Updated dependencies [97d889f]
- Updated dependencies [9adc0cd]
- Updated dependencies [24e03ff]
- Updated dependencies [b43c94c]
- Updated dependencies [dfdc8a6]
- Updated dependencies [e23101b]
  - @weasel-js/geom@1.14.0
  - @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- Updated dependencies [7e5f9e3]
- Updated dependencies [c7516cd]
- Updated dependencies [8c39126]
- Updated dependencies [769eef8]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0
  - @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- Updated dependencies [7e5f9e3]
- Updated dependencies [c7516cd]
- Updated dependencies [8c39126]
- Updated dependencies [769eef8]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0-rc.0
  - @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- Updated dependencies [dbd6711]
- Updated dependencies [13e597d]
- Updated dependencies [94ebd35]
  - @weasel-js/geom@1.12.0
  - @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- Updated dependencies [4d99526]
- Updated dependencies [13fc67f]
- Updated dependencies [50da815]
- Updated dependencies [0f455dc]
- Updated dependencies [15efc86]
- Updated dependencies [07b686c]
- Updated dependencies [041bc38]
- Updated dependencies [2b267d5]
- Updated dependencies [8f2c044]
- Updated dependencies [71d4416]
- Updated dependencies [cee04b9]
- Updated dependencies [e1eeb08]
  - @weasel-js/geom@1.11.1
  - @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- Updated dependencies [304f53a]
- Updated dependencies [60d8e39]
- Updated dependencies [ed0e096]
- Updated dependencies [5338358]
- Updated dependencies [6072e93]
- Updated dependencies [53ba41a]
- Updated dependencies [7162a7a]
- Updated dependencies [765cd31]
- Updated dependencies [8374354]
- Updated dependencies [5adbb76]
- Updated dependencies [63b310c]
- Updated dependencies [ebb8804]
- Updated dependencies [fb75358]
- Updated dependencies [7cbedd8]
- Updated dependencies [c17c978]
- Updated dependencies [a4c99c1]
- Updated dependencies [c53b0ae]
- Updated dependencies [c4840ed]
- Updated dependencies [616a4b2]
- Updated dependencies [0677769]
- Updated dependencies [974682d]
- Updated dependencies [7afe8cd]
- Updated dependencies [71c079d]
- Updated dependencies [dcca70c]
- Updated dependencies [5f12888]
- Updated dependencies [d18df3e]
- Updated dependencies [46c731d]
- Updated dependencies [36eca7a]
- Updated dependencies [c1680fd]
- Updated dependencies [0430dcc]
- Updated dependencies [1be2ea9]
- Updated dependencies [c2048de]
- Updated dependencies [9073669]
- Updated dependencies [f082c83]
- Updated dependencies [db8c16e]
- Updated dependencies [4df0749]
- Updated dependencies
- Updated dependencies [365ab72]
- Updated dependencies [7a31f9d]
- Updated dependencies [4cec295]
- Updated dependencies [1faab2d]
- Updated dependencies [d705830]
- Updated dependencies [329aa39]
  - @weasel-js/registry@1.11.0
  - @weasel-js/geom@1.11.0

## 1.10.1

### Patch Changes

- Updated dependencies [cbd5b4d]
- Updated dependencies [aaa2b4f]
- Updated dependencies [c7b7ed5]
- Updated dependencies [ee59ccd]
- Updated dependencies [9eefcc7]
- Updated dependencies [886380f]
- Updated dependencies [d8b51a4]
- Updated dependencies [62e766c]
- Updated dependencies [ab9ea7a]
- Updated dependencies [e962494]
  - @weasel-js/geom@1.10.1
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- 3bda2ef: A subscriber that throws no longer stops the subscribers after it, or throws into whatever caused the notify, in a canvas source's `subscribeFrame` and a HUD's `subscribeFocus` and `subscribeFrame`. Each now notifies through `createEmitter`, so the error goes to `console.error` as `weasel: a subscriber threw`. Both packages now depend on `@weasel-js/registry`.
- Updated dependencies [a86d79f]
- Updated dependencies [1837952]
- Updated dependencies [126116b]
- Updated dependencies [b260415]
- Updated dependencies [54174b6]
- Updated dependencies [4edad85]
- Updated dependencies [335f192]
- Updated dependencies [7b9de2d]
- Updated dependencies [ea54a64]
- Updated dependencies [955defa]
- Updated dependencies [27b827e]
- Updated dependencies [ee08fa5]
- Updated dependencies [46fcc7e]
- Updated dependencies [a297730]
  - @weasel-js/geom@1.10.0
  - @weasel-js/registry@1.10.0

## 1.9.4

### Patch Changes

- 0d82f92: `View`, `ZOOM_FLOOR`, and a pure `normalizeZoom` live in `@weasel-js/geom`; routing and core re-export them under the names they had. `@weasel-js/loupe` depends on geom and no longer peers on core, so its framework-free model installs without core or React. routing gains a dependency on geom. loupe's model no longer logs core's dev warning for an invalid zoom factor; it still clamps it.
- Updated dependencies [a843f5a]
- Updated dependencies [f66ec41]
- Updated dependencies [1896646]
- Updated dependencies [ccf595e]
- Updated dependencies [546fd8a]
- Updated dependencies [310c9db]
- Updated dependencies [ad0b554]
- Updated dependencies [7da269f]
- Updated dependencies [f21325d]
- Updated dependencies [bb5c5dc]
- Updated dependencies [04caa20]
- Updated dependencies [9e51015]
- Updated dependencies [4d559ca]
- Updated dependencies [0cf2bf4]
- Updated dependencies [8953d33]
- Updated dependencies [0d82f92]
  - @weasel-js/geom@1.9.4

## 1.9.3

### Patch Changes

- Updated dependencies [6a1afa1]
- Updated dependencies [c28a3cb]
- Updated dependencies [7cb27b7]
- Updated dependencies [e05c820]
  - @weasel-js/core@1.9.3

## 1.9.2

### Patch Changes

- Updated dependencies [3ba97df]
- Updated dependencies [1b7af8d]
  - @weasel-js/core@1.9.2

## 1.9.1

### Patch Changes

- Updated dependencies [c63f934]
  - @weasel-js/core@1.9.1

## 1.9.0

### Patch Changes

- Updated dependencies [c06cc26]
- Updated dependencies [dc5bcfc]
- Updated dependencies [0b8d6f8]
- Updated dependencies [0004749]
- Updated dependencies [1b22863]
- Updated dependencies [ad0da6c]
- Updated dependencies [2b03077]
- Updated dependencies [718769e]
- Updated dependencies [3088756]
- Updated dependencies [63d0bf8]
- Updated dependencies [4146713]
- Updated dependencies [24b2eaf]
  - @weasel-js/core@1.9.0

## 1.8.1

### Patch Changes

- f9ebc47: A labkit loupe can now enlarge the pixels of any canvas, not only labkit's own 2D layers. `<TrialLoupe source={…}>` takes a canvas, a context on one (2D, WebGL or WebGL2), a function returning one once it exists, or a `CanvasSource`. With a `source` and no `render`, the lens is a pixel lens over that canvas, and `onColorChange` reads its color. With `render` as well, `render` draws the lens and the source answers `onColorChange`. The canvas's backing store is mapped to the lens through its laid-out box, so a canvas drawn at any device-pixel ratio, or stretched, lines up.
  
  A WebGL canvas made without `preserveDrawingBuffer` is cleared once the browser composites it, so a lens reading it on its own frame sees nothing. `createCanvasSource(gl)`, new in `@weasel-js/loupe` and re-exported from `@weasel-js/labkit/loupe`, handles this: the drawing code calls `source.capture()` right after each draw, and the source copies the frame while it still exists — only while a lens is up, so it costs nothing otherwise. A canvas that draws on demand passes `requestRedraw`, which the source calls when a lens comes up with no current frame. The reported color follows the source's frames: the first aim reports a color as soon as a frame is captured, and a still aim keeps reporting as the canvas redraws. That rides on two general pieces — `LoupeModel.resample()`, which samples the aim again without moving it, and `useLoupe`'s `subscribeResample`, which calls it on whatever signal the caller has while the lens is up. A source made from a WebGL context knows it needs capturing; if it is read for about two seconds with no capture, it logs one warning naming the fix. `SourceLoupe`, `drawSourceLens`, `sampleSource`, `sourceBoxIn` and `resolveLoupeSource` are the pieces `<TrialLoupe>` builds this from.
- 06e5299: A loupe can be square, and its host can say where it goes. `<TrialLoupe>` takes `shape: 'circle' | 'square'` and `place({ aim, factor })`, which returns the box to draw the lens in (`center`, `width`, `height`), and optionally the point it shows (`shows`) and the factor it shows it at (`factor`); `null` keeps the default `diameter` circle on the aim. `place` is called while the lens renders, with the wheel's factor. `placeBand` (`@weasel-js/loupe`, re-exported from `@weasel-js/labkit/loupe`) fits a lens to a region shown whole: magnified by the factor or by less where that would make the lens wider or taller than the host, and moved to stay on the host while still showing the region's middle.
  
  `useLoupe` returns the resolved `lens`; `onColorChange` still reports the color under the aim, and `pick` maps through the placed lens. Everything that took a lens `diameter` — `LoupeBubble`, the painters, `lensCamera`, `lensSourceRect`, `drawCanvasLens`, `drawSourceLens` and `sourceRegion` — now also takes `{ width, height }`. A `LoupeSurface.lens()` may return `shows` and `factor` beside its rectangle.
- Updated dependencies [e07c4ca]
- Updated dependencies [934f195]
- Updated dependencies [bf522cf]
- Updated dependencies [c49c9e0]
- Updated dependencies [2123049]
  - @weasel-js/core@1.8.1

## 1.8.0

### Patch Changes

- Updated dependencies [d24f51f]
- Updated dependencies [4db0f2e]
- Updated dependencies [c1aa1f6]
- Updated dependencies [2432ce3]
- Updated dependencies [9b1ff50]
  - @weasel-js/core@1.8.0

## 1.7.3

### Patch Changes

- @weasel-js/core@1.7.3

## 1.7.2

### Patch Changes

- Updated dependencies [06ee1e6]
- Updated dependencies [88e298e]
- Updated dependencies [0756a82]
- Updated dependencies [b18ef4a]
  - @weasel-js/core@1.7.2

## 1.7.1

### Patch Changes

- Updated dependencies [6f59206]
- Updated dependencies [716ea36]
- Updated dependencies [2d7003a]
- Updated dependencies [e17fe2c]
- Updated dependencies [f457e7c]
- Updated dependencies [8635031]
- Updated dependencies [276bad1]
- Updated dependencies [efc5727]
- Updated dependencies [108551d]
- Updated dependencies [a5bc201]
- Updated dependencies [4e18c9f]
- Updated dependencies [112c781]
- Updated dependencies [ac2e76e]
- Updated dependencies [9c164e2]
- Updated dependencies [85d62a7]
- Updated dependencies [dfd926f]
- Updated dependencies [3d80c9f]
- Updated dependencies [a1ecaac]
- Updated dependencies [886fefd]
- Updated dependencies [04b0b96]
- Updated dependencies [27bcf57]
- Updated dependencies [a7f2103]
- Updated dependencies [b2fd89a]
- Updated dependencies [4212d2d]
- Updated dependencies [12263bc]
- Updated dependencies [b5cc59f]
- Updated dependencies [e2f1968]
- Updated dependencies [1524403]
- Updated dependencies [bfc4b21]
- Updated dependencies [f046160]
- Updated dependencies [9f83b33]
- Updated dependencies [3c1def2]
- Updated dependencies [ae6e8ac]
- Updated dependencies [4b570e5]
- Updated dependencies [251fb64]
- Updated dependencies [9bfdda9]
- Updated dependencies [b554ee0]
- Updated dependencies [702829d]
- Updated dependencies [9cad63b]
- Updated dependencies [b228015]
- Updated dependencies [53cdd41]
- Updated dependencies [33b7ac2]
- Updated dependencies [fa67cbf]
- Updated dependencies [8f68fa8]
- Updated dependencies [25448ee]
- Updated dependencies [88c1ae3]
- Updated dependencies [dcc9834]
- Updated dependencies [365c762]
- Updated dependencies [941e941]
- Updated dependencies [b20df31]
- Updated dependencies [55ef61f]
- Updated dependencies [712de19]
- Updated dependencies [67d95c8]
- Updated dependencies [8a68b6c]
- Updated dependencies [16a0476]
- Updated dependencies [6f03bf7]
- Updated dependencies [72379f6]
- Updated dependencies [7f7d153]
- Updated dependencies [d9cdff1]
- Updated dependencies [63d0ece]
- Updated dependencies [f8bde12]
- Updated dependencies [685a086]
- Updated dependencies [90a4686]
- Updated dependencies [7e08265]
- Updated dependencies [d60a422]
- Updated dependencies [dde2315]
- Updated dependencies [4cb55b7]
- Updated dependencies [fb21799]
- Updated dependencies [fe9a91e]
- Updated dependencies [3a68365]
- Updated dependencies [43ad590]
- Updated dependencies [4cef954]
- Updated dependencies [c4cc60f]
- Updated dependencies [6df279e]
- Updated dependencies [09ff2c1]
- Updated dependencies [637945e]
- Updated dependencies [5308126]
  - @weasel-js/core@1.7.1

## 1.7.0

### Patch Changes

- Updated dependencies [b1142a7]
- Updated dependencies [96adc78]
- Updated dependencies [240138b]
- Updated dependencies [21ee45b]
- Updated dependencies [32bb3be]
- Updated dependencies [2e34d59]
- Updated dependencies [32c5fb4]
- Updated dependencies [0047d33]
- Updated dependencies [ad0378f]
- Updated dependencies [b4227b8]
- Updated dependencies [0cecdcf]
- Updated dependencies [7c3cc5d]
- Updated dependencies [722b267]
- Updated dependencies [52078c5]
- Updated dependencies [197fdf7]
- Updated dependencies [5acf166]
- Updated dependencies [7f7b04f]
- Updated dependencies [fc3de06]
- Updated dependencies [b8f2007]
- Updated dependencies [fd178be]
- Updated dependencies [5201b8e]
- Updated dependencies [bc2a7ef]
- Updated dependencies [6819653]
- Updated dependencies [793987a]
- Updated dependencies [ca2f45f]
- Updated dependencies [082c63f]
- Updated dependencies [242e9f7]
- Updated dependencies [f8f0160]
- Updated dependencies [455e4bc]
- Updated dependencies [a028cc3]
- Updated dependencies
- Updated dependencies [667f14f]
- Updated dependencies [e442bcb]
- Updated dependencies [aad77d3]
- Updated dependencies [8999210]
- Updated dependencies [94cf4cd]
- Updated dependencies [d647c9b]
- Updated dependencies [d7aaeb1]
- Updated dependencies [38f524c]
- Updated dependencies [2336d9c]
- Updated dependencies [71d54e4]
- Updated dependencies [03e9385]
- Updated dependencies [8c1cd8d]
- Updated dependencies [d5a9fbf]
- Updated dependencies [3a20620]
  - @weasel-js/core@1.7.0

## 1.6.1

### Patch Changes

- Updated dependencies [b209a8e]
- Updated dependencies [7683659]
  - @weasel-js/core@1.6.1

## 1.6.0

### Patch Changes

- Updated dependencies [16c0da2]
- Updated dependencies [b8ebef6]
- Updated dependencies [c373af4]
- Updated dependencies [bfe6a4f]
- Updated dependencies [6857b4d]
- Updated dependencies [bbaefca]
- Updated dependencies [0cf6a0d]
- Updated dependencies [811abcd]
- Updated dependencies [7c53d1a]
- Updated dependencies [5345efb]
- Updated dependencies [87fd8a8]
- Updated dependencies [6f14f6f]
- Updated dependencies [c1f82e2]
- Updated dependencies
- Updated dependencies [97561f1]
- Updated dependencies [89926b5]
- Updated dependencies [9f86dec]
- Updated dependencies [4074270]
- Updated dependencies [debfd5d]
- Updated dependencies [d975afa]
- Updated dependencies [62d8d7c]
  - @weasel-js/core@1.6.0

## 1.5.2

### Patch Changes

- Updated dependencies [1c695cb]
- Updated dependencies [24a2dae]
- Updated dependencies [564deb4]
- Updated dependencies [8ffd746]
- Updated dependencies [37e8105]
- Updated dependencies [6d79849]
  - @weasel-js/core@1.5.2

## 1.5.1

### Patch Changes

- Updated dependencies [5769e02]
- Updated dependencies [f644eac]
- Updated dependencies [9becb93]
- Updated dependencies [b984947]
- Updated dependencies [7e9a230]
- Updated dependencies [72fde09]
- Updated dependencies [e9051ac]
- Updated dependencies [626bace]
- Updated dependencies [f4049be]
- Updated dependencies [432b143]
- Updated dependencies [4f9fd3b]
- Updated dependencies [91973a7]
- Updated dependencies [86be3eb]
- Updated dependencies [51372f1]
- Updated dependencies [2a63f31]
- Updated dependencies [66e0e10]
- Updated dependencies [8b79c20]
- Updated dependencies [b6a5eed]
- Updated dependencies [98ad39c]
- Updated dependencies [67f3867]
- Updated dependencies [f663199]
- Updated dependencies [a80e8db]
- Updated dependencies [a7519a1]
- Updated dependencies [187593e]
- Updated dependencies [08a3aec]
- Updated dependencies [d963d14]
- Updated dependencies [edb825a]
- Updated dependencies [229a16a]
- Updated dependencies [f9feecc]
- Updated dependencies [b981856]
- Updated dependencies [0662a2d]
- Updated dependencies [c0fa540]
- Updated dependencies [21ce23e]
- Updated dependencies [ff17dd7]
- Updated dependencies [f2b8d57]
- Updated dependencies [29f6ed0]
- Updated dependencies [fb6d8e5]
- Updated dependencies [ca7c737]
  - @weasel-js/core@1.5.1

## 1.5.0

### Patch Changes

- c758b4d: The loupe reads the pixels it is aimed at. Two fixes:
  
  - **Its color comes off the frame after the aim.** `loupe.color` and `onColorChange` were read at aim time, which returns the frame before the aim. They now settle on the next frame to land. `pick()` still answers immediately, and now returns `null` if no frame has landed yet. On `@weasel-js/loupe`, a `LoupeSurface` that offers `subscribeFrame` gets this deferred sampling; a surface without it is sampled at aim time, as before.
  - **It works over a pane of a shared canvas.** `CanvasExtensionApi.getSurfaceRect()` returns the rect of `surface` the canvas paints into: the pane's rect under `paintInto`, otherwise the whole canvas. Pass it as `createLoupe`'s new `region` option. The readback then offsets the aim by the pane's origin and stays inside the pane. Before, the loupe over a `paintInto` pane magnified whatever sat at the same offset from the shared canvas's corner.
  
  Anything that implements `CanvasExtensionApi` by hand now has to supply `getSurfaceRect`.
- ab90aa7: Views now clamp zoom to a positive floor. A view's zoom is always finite and at
  least `ZOOM_FLOOR` (1e-9); a zoom of 0, a negative one, `NaN` or `Infinity`
  becomes the floor, and a non-finite position becomes 0. Dev builds warn once
  when that happens. A negative `View.scale` axis is still a flipped (y-up) axis
  and keeps its sign.
  
  The rule lives in `normalizeZoom`, with `normalizeView` applying it to a `View`,
  and every place a view enters the kit goes through it: `<Canvas>` and
  `<SceneCanvas>` (the `view` and `defaultView` props, `setView`, the `view` dep),
  `<CanvasView>` (including a thunked `view`), `<SceneViewCanvas>`,
  `<MinimapCanvas>`, `createViewportLayer`, camera animation targets, `zoomAt`,
  `fitViewToBounds` and `fitZoom`. In labkit, `CanvasStack`, `Stage`, `usePanZoom`,
  `zoomAt`, `centerOn`, `ZoomControl`, a trial's zoom chrome and `as2DView` do the
  same through the new `normalize2DView` and `withZoom`. A loupe's magnification
  follows the same rule.
  
  So `screenToWorld`, `canvasCoords` and affordance hit-testing stay finite
  without handling a zero zoom themselves. `pxExtent` no longer guards a zero
  axis, which a view can no longer have, and labkit's `zoomAt` now treats a
  non-finite opening zoom as the floor rather than as 1.
- Updated dependencies [9190fc9]
- Updated dependencies [a2feeb0]
- Updated dependencies [3ecc1be]
- Updated dependencies [dd48085]
- Updated dependencies [efaf707]
- Updated dependencies [7586835]
- Updated dependencies [6385c68]
- Updated dependencies [2f1ddd0]
- Updated dependencies [ea285a2]
- Updated dependencies [c758b4d]
- Updated dependencies [a41a83a]
- Updated dependencies [794b4ff]
- Updated dependencies [b65f4df]
- Updated dependencies [90f0bd8]
- Updated dependencies [b5b8b69]
- Updated dependencies [b2f2d45]
- Updated dependencies [6f5ff46]
- Updated dependencies [edd5b39]
- Updated dependencies [2e2041b]
- Updated dependencies [65806bc]
- Updated dependencies [a614be4]
- Updated dependencies [ef60ff6]
- Updated dependencies [269d432]
- Updated dependencies [486f631]
- Updated dependencies [0f374d8]
- Updated dependencies [d25a09d]
- Updated dependencies [deb9e79]
- Updated dependencies [830cf7e]
- Updated dependencies [50d2881]
- Updated dependencies [a5f738a]
- Updated dependencies [ab90aa7]
  - @weasel-js/core@1.5.0

## 1.4.4

### Patch Changes

- Updated dependencies [9ce6f00]
- Updated dependencies [6f876a7]
- Updated dependencies [ed400a3]
- Updated dependencies [fc00dae]
- Updated dependencies [730da55]
- Updated dependencies [60ba9d9]
- Updated dependencies [5732951]
- Updated dependencies [2ff4824]
- Updated dependencies [3d89141]
- Updated dependencies [4a128c4]
- Updated dependencies [aee9d92]
- Updated dependencies [c067221]
- Updated dependencies [26d40bf]
- Updated dependencies [b8d2940]
- Updated dependencies [b5e2cd9]
- Updated dependencies [89276ee]
- Updated dependencies [36950d8]
- Updated dependencies [4f8c6b2]
- Updated dependencies [1240956]
  - @weasel-js/core@1.4.4

## 1.4.3

### Patch Changes

- Updated dependencies [2de5a37]
- Updated dependencies [10e1ab6]
- Updated dependencies [eb0d6ce]
- Updated dependencies [75969f6]
- Updated dependencies [0d40f94]
- Updated dependencies [713f98a]
- Updated dependencies [85f4a21]
- Updated dependencies [4bb0341]
- Updated dependencies [e0d5580]
- Updated dependencies [edf99d5]
- Updated dependencies [2723cc7]
- Updated dependencies [0ca0aca]
- Updated dependencies [3583ca3]
- Updated dependencies [fc16cac]
- Updated dependencies [6d4bbeb]
- Updated dependencies [995fde2]
- Updated dependencies [6e4fb4d]
- Updated dependencies [b0fba6a]
  - @weasel-js/core@1.4.3

## 1.4.2

### Patch Changes

- Updated dependencies [bfb0595]
- Updated dependencies [3b07b13]
- Updated dependencies [8e9eb1d]
  - @weasel-js/core@1.4.2

## 1.4.1

### Patch Changes

- Updated dependencies [dcef92c]
- Updated dependencies [73039aa]
- Updated dependencies [b91a8dd]
- Updated dependencies [caad52f]
- Updated dependencies [0b0f13f]
- Updated dependencies [00af9ac]
- Updated dependencies [9b9224c]
  - @weasel-js/core@1.4.1

## 1.4.0

### Patch Changes

- 0d0c885: Split the loupe's model out of its painter
  
  The loupe was a WebGL widget all the way down: `createLoupe` held both the
  state a magnifier has — where it is aimed, how far it magnifies, whether it is
  showing a re-render or actual pixels, what colour it is over — and the code
  that draws that into a HUD window. None of the first half is about GL, and a
  surface that is not a WebGL canvas could not have any of it.
  
  `@weasel-js/loupe` is the model on its own. It asks a `LoupeSurface` five
  questions — where is the lens, does it cover this point, what colour is here,
  can anyone still see it, and please repaint — and answers with aim, factor,
  mode, colour and picking, including the freeze rule that keeps a stationary
  lens' own borders reachable and the refusal to report a lens' chrome as
  artwork. The pure geometry (`loupeInnerView`, `loupeSourcePoint`) moved with
  it.
  
  `createLoupe`'s API is unchanged; it is now a painter over that model, and
  `@weasel-js/hud` re-exports `loupeInnerView` from its new home. A painter for
  a surface that is not a WebGL canvas no longer has to reimplement a magnifier
  to exist.
- Updated dependencies [eb16573]
- Updated dependencies [6650d67]
- Updated dependencies [04ea2e8]
- Updated dependencies [b656ebf]
- Updated dependencies [1214ff5]
- Updated dependencies [5295c34]
- Updated dependencies [2fbf611]
- Updated dependencies [36b6ee7]
- Updated dependencies [7a0c568]
- Updated dependencies [a7fa697]
- Updated dependencies [2272682]
- Updated dependencies [503b56d]
- Updated dependencies [ac2deea]
- Updated dependencies [23ffb2f]
- Updated dependencies [016851c]
- Updated dependencies [c9dd37f]
- Updated dependencies [9a000ea]
- Updated dependencies [016851c]
- Updated dependencies [8ddec11]
- Updated dependencies [28894b9]
- Updated dependencies [c4ccd0a]
  - @weasel-js/core@1.4.0
