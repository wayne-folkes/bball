# Sound credits

**Music** (`music/`): nine tracks, one for each court. We changed them all: `tools/loops.py` cuts each one down to a loop, evens out the loudness and re-encodes it.

Four are by [Alex-Productions](https://onsound.eu/), promoted by [free-stock-music.com](https://www.free-stock-music.com), used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

| File | Track |
|---|---|
| `oldschool.mp3` | [Old School Hip-Hop Vlog Music](https://www.free-stock-music.com/alex-productions-old-school-hip-hop-vloag-music.html) |
| `funky.mp3` | [Funky Lo-Fi Hip Hop \| FUNKY](https://www.free-stock-music.com/alex-productions-funky-lo-fi-hip-hop.html) |
| `flow.mp3` | [Flow](https://www.free-stock-music.com/alex-productions-flow.html) |
| `style.mp3` | [Stylish Cool Rap Hip-Hop \| Style](https://www.free-stock-music.com/alex-productions-stylish-cool-rap-hip-hop-style.html) |

Five are from [ccMixter](https://ccmixter.org), also under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). They were made from other people's recordings, which are credited with them and are CC BY too.

| File | Track | Made with |
|---|---|---|
| `wozzie.mp3` | [Mr. Wozzie](https://ccmixter.org/files/Robbero/51883) by Robbero | [Nocturnal](https://ccmixter.org/files/doxent/51454) and [Mysterium](https://ccmixter.org/files/doxent/50929) by Doxent Zsigmond |
| `impala.mp3` | [Black Impala](https://ccmixter.org/files/Robbero/66281) by Robbero | [2023 02 28 scrambled piano loop 01](https://ccmixter.org/files/Nurykabe/66122) by Morusque |
| `mountains.mp3` | [Mountains (Hip hop instrumental)](https://ccmixter.org/files/Robbero/42877) by Robbero | [Mountains (Raw upright piano impro on Zoom H2n)](https://ccmixter.org/files/doxent/42760) by Doxent Zsigmond |
| `sax.mp3` | [Sax on the Beach](https://ccmixter.org/files/JohnDope/53908) by John Dope | [Paloseco Brazz Muted Trumpet Blues Samples](https://ccmixter.org/files/waldhorn33/11479) by The Paloseco Brazz Orchestra, and [Sax alto](https://ccmixter.org/files/stefsax/7585) by stefsax ([CC BY 2.5](https://creativecommons.org/licenses/by/2.5/)) |
| `spheres.mp3` | [Spheres (Hip Hop Instrumental)](https://ccmixter.org/files/Robbero/43483) by Robbero | [Spheres](https://ccmixter.org/files/doxent/43475) by Doxent Zsigmond |

**The MC** (`mc/`): a computer voice, not a recording of anyone. [Maya1](https://huggingface.co/maya-research/maya1) (Apache 2.0) invented it from a written description, and [Chatterbox](https://huggingface.co/ResembleAI/chatterbox) (MIT) by Resemble AI reads the lines. Our own words, recorded by `tools/mc.py`.

**Effects** (`sfx/`): mixed from CC0 drum recordings from freesound.org, as shipped with Sonic Pi, and the CC0 "SFX Kit" by Wyzowl (`@fastmotion/sfx` on npm). The whistle, horn, shoe squeaks, train and crowd are synthesised, the crowd's reactions by `tools/stands.py`.

**Motion** (`src/motion.js`): the data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

## FluidR3 GM licence

Only for the earlier tunes that `tools/audio.py` can still render. None of them ship with the game.

Copyright © 2000-2002, 2008 Frank Wen. Copyright © 2008 Toby Smithe.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
