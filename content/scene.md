---
title: Desk lamp in 3D, an example to try
description: Turn a folding desk lamp, bend its arm, compare quick with ray-traced light and change the guest count. A small example of the 3D workspace in DENBOX AI.
---
# A desk lamp you can bend, light and change

::lead A small part of the 3D workspace of the Mac app, in your browser, with a made-up scene.

::lamp

## One fact changes. Three documents follow.

**A made-up example of what the Mac app can do.** Eight more people come to a made-up supper on the roof. The invitation, the budget and the slide take the new number, and what is still true stays as it was. [Skip the story](#what-to-try)

::story

[Try the Moonrise example](page:moonrise), where you review each change before it counts.

## What to try

- **Change the guests.** The invitation on the table and its budget are written again. The old figure stays beside the new one, and **Look at the paper** takes you close. **Undo** brings the last change back.
- **Look around.** Drag the picture. The shade, the insert and the paper are real geometry, so you can also look under the shade.
- **Bend the arm.** Move the yellow handle on the arm, or the slider. The arm is one Bézier curve, and its shape is computed again while you drag.
- **Play the hinge.** The shade goes from folded to spread out in two seconds. The slider stops at any moment in between.
- **Compare the light.** **Quick** is drawn again as you move (its term is raster: triangles with a shadow map). **Ray-traced** follows single rays, with soft shadows, reflections and light through the insert. **Half and half** shows both on the same picture. Look at the coloured rim and at the shadows on the paper.

## What the paper says

The supper is invented. A ticket costs $18, the rent for the roof is $90, and each guest costs $7. The small budget follows from the number of guests:

::lamp table

Page and picture work without JavaScript and without a graphics chip. The 3D view needs both.

## What it does on your device

The page loads the still picture first. The engine comes from this website after you press **Try it in 3D**. No AI model takes part, no file is uploaded, and your changes are gone when you leave the page.

Ray tracing runs in the shaders of your graphics chip, with a limit for rays, bounces and time. It does not use the special ray tracing hardware of newer chips. While you turn the lamp, and while the page is out of sight, it rests. If your device asks for less motion, the hinge jumps to its end instead of moving.

:::note
**What this page does not show.** It is a sample, not the app. In the app you find much more: choose **Open 3D workspace** on the page of a new chat. A legal case and a temporary chat can’t hold a 3D scene. [What the workspace can do](page:tour#open-a-3d-scene)
:::

[See what the app does](page:tour) or [go to the downloads](page:downloads).
