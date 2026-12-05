# Gera a narração em inglês, uma fala por cena, com a voz Zira (SAPI). Ajusta a velocidade para caber na cena.
Add-Type -AssemblyName System.Speech
$out = 'C:\Users\Administrator\.claude\jobs\ed92d64a\tmp\narr'
$scenes = @(
  @(8,  "Hi! I'm Lina. Before you click, pay, or sign anything, ask Lina."),
  @(12, "Scammers target the people who trust the most: older adults and first-time investors. And nobody can easily check what is official."),
  @(9,  "Simple screens, a one, two, three flow, and Lina as a friendly assistant. Paste a message, and she checks it right on your device."),
  @(13, "Hi mom, I changed my number. Send me a Pix, and don't tell dad. Lina says: stop! One main action, three clear steps, and the details only if you want them."),
  @(10, "A fake web address, with a capital I instead of an L. Lina compares it with the signed official registry, and catches the imitation."),
  @(8,  "A real advisor reads you a short-lived code. In the signed registry, it's official. If not, hang up."),
  @(13, "Instead of forwarding it on WhatsApp, the family brings the message to a shared board. Lina colors it by risk, groups what is spreading, and the tech-savvy grandson gives his advice."),
  @(12, "Export a WhatsApp group, and Lina reads it on the device. She finds scams, links, and disguised files, and discards personal chats. Names become participants."),
  @(8,  "One link invites children and grandchildren to join the family. It carries names and roles, never messages."),
  @(13, "Wallets show cryptic codes. Lina translates: this wallet could spend your entire balance, with no limit. And she simulates the before and after."),
  @(13, "The system that writes to the blockchain is an ordinary server. We attacked our own copy with eight flaws, fixed them, and proved it with automated tests."),
  @(12, "We measure live, with every error in plain sight, and a confidence interval for each number."),
  @(12, "On messages from authors we had never seen, about ninety-eight percent of scams turn red. And we show the cost: two to three percent false alarms."),
  @(13, "A collaborative network, with consent: anonymous alerts, updates signed by two of three maintainers, and simulated scam training."),
  @(10, "Verifiable trust is the product. It works today, in the browser, with nothing to install. Before you click, ask Lina!")
)
$t = 0.0
$i = 0
foreach ($s in $scenes) {
  $d = [double]$s[0]; $txt = $s[1]
  $f = Join-Path $out ("s{0:D2}.wav" -f $i)
  $rate = 0
  while ($true) {
    $syn = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $syn.SelectVoice('Microsoft Zira Desktop'); $syn.Rate = $rate
    $syn.SetOutputToWaveFile($f); $syn.Speak($txt); $syn.Dispose()
    $len = (Get-Item $f).Length
    $sec = ($len - 44) / 44100.0   # 22,05 kHz, 16 bits, mono
    if ($sec -le ($d - 0.7) -or $rate -ge 5) { break }
    $rate++
  }
  "{0:D2} start={1} d={2} audio={3:N1}s rate={4}" -f $i, $t, $d, $sec, $rate
  "$t" | Out-File -Encoding ascii (Join-Path $out ("s{0:D2}.start" -f $i))
  $t += $d; $i++
}
