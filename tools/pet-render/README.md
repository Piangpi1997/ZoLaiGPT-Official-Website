# See and test the new pet without a browser

`host.js` runs `app/renew/zolai-pet3.js` with a recording WebGL stand-in, compiles the engine's own shader text as C++ and draws the picture on the CPU. It needs Node, g++ and Python with Pillow. It downloads nothing.

    node tools/pet-render/host.js app/renew/zolai-pet3.js out.png koko:real:code,lavi:plush:love 400 460 2 high
    node tools/pet-render/engine.test.js app/renew/zolai-pet3.js ./../../app/renew/pet-brain.js   # every action, pet and style
    node --test tools/pet-render/brain.test.js                                                    # what the pet understands

It shows shape, fur, light and pose. It does not measure speed: check that on a phone.
