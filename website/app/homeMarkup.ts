/* eslint-disable */
// Ported from the design canvas (HomeSplit6.dc.html). Static markup rendered via
// dangerouslySetInnerHTML; animation + interactions live in homeAnim.ts.
export const HOME_HTML = String.raw`
<div style="min-height: 100vh; box-sizing: border-box; background: #FFFFFF; color: #1C1917; font-family: Inter, -apple-system, system-ui, sans-serif; display: flex; flex-direction: column; -webkit-font-smoothing: antialiased">

<header class="site-head" style="width: 100%; max-width: 1224px; margin: 0 auto; box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 24px; padding: 16px 24px">
<a href="/" style="display: flex; align-items: center; min-height: 44px; color: #1C1917; text-decoration: none"><svg width="63" height="36" viewBox="0 0 245 140" fill="none" role="img" aria-label="nacho" xmlns="http://www.w3.org/2000/svg"><path d="M36.239 21.244 C31.0838 9.82436 41.3339 -2.52292 53.5024 0.448335 L179.208 31.1425 C190.465 33.8911 194.511 47.8102 186.482 56.1681 L110.391 135.379 C110.391 135.379 90.2317 140.848 85.8535 131.149 Z" fill="#1c1917"></path><path d="M5.9383 50.729C7.25191 50.729 8.56535 51.0452 10.2993 52.6219L31.8453 71.9672V51.3083H41.7776V80.4304C41.7774 85.1086 38.9388 87.0528 35.7859 87.0528C34.4198 87.0528 33.1062 86.738 31.4249 85.1613L9.87892 65.816V86.4748H0V57.3007C0 52.6222 2.83786 50.729 5.9383 50.729Z" fill="currentColor"></path><path d="M135.944 60.455H119.653C113.768 60.4552 109.354 63.9764 109.354 69.0224C109.354 74.0162 113.715 77.4334 119.653 77.4336H142.933L135.944 86.4748H119.653C107.462 86.4746 98.4756 78.7477 98.4756 68.5499C98.4756 58.2468 107.462 51.3085 119.653 51.3083H142.933L135.944 60.455Z" fill="currentColor"></path><path d="M157.64 63.7656H178.555V51.3083H189.38V86.4748H178.555V72.9123H157.64V86.4748H146.709V51.3083H157.64V63.7656Z" fill="currentColor"></path><path fill-rule="evenodd" clip-rule="evenodd" d="M219.304 87.0528C202.173 87.0527 193.608 81.4284 193.608 68.8649C193.608 56.3016 202.173 50.7291 219.304 50.729C236.435 50.7291 245 56.3016 245 68.8649C245 81.4284 236.435 87.0527 219.304 87.0528ZM204.433 68.8649C204.433 61.2956 208.374 59.8757 219.304 59.8757C230.234 59.8757 234.175 61.2956 234.175 68.8649C234.175 76.4345 230.234 77.9061 219.304 77.9061C208.374 77.9061 204.433 76.4345 204.433 68.8649Z" fill="currentColor"></path><path fill-rule="evenodd" clip-rule="evenodd" d="M48.7224 77.8447L65.1481 54.6723C66.589 52.6647 68.6812 50.7314 71.9792 50.7314C75.2771 50.7314 77.3693 52.6647 78.8102 54.6723L95.2359 77.8447C97.8025 81.4653 95.2145 86.4748 90.7775 86.4748H53.1809C48.7438 86.4748 46.1558 81.4653 48.7224 77.8447ZM61.8707 77.4336L71.9792 63.1355L82.0876 77.4336H61.8707Z" fill="currentColor"></path><g filter="url(#nachoLogoShadow)"><path d="M135.577 60.7236H119.286C113.401 60.7238 108.987 64.245 108.987 69.291C108.987 74.2847 113.348 77.702 119.286 77.7021H142.565L135.577 86.7432H119.286C107.094 86.743 98.1079 79.0163 98.1079 68.8184C98.1079 58.5153 107.094 51.5773 119.286 51.5771H142.565L135.577 60.7236ZM157.272 64.0342H178.187V51.5771H189.012V52.1758C188.329 53.6892 187.369 55.1307 186.115 56.4365L170.03 73.1807H157.272V86.4609L157.001 86.7432H146.341V51.5771H157.272V64.0342ZM71.6118 51C74.9095 51.0001 77.002 52.9329 78.4429 54.9404L94.8687 78.1133C97.435 81.7339 94.8466 86.7432 90.4097 86.7432H65.3188L56.3374 66.8506L64.7808 54.9404C66.2216 52.933 68.3141 51 71.6118 51ZM61.5034 77.7021H81.7202L71.6118 63.4043L61.5034 77.7021Z" fill="white"></path></g><defs><filter id="nachoLogoShadow" x="52.3374" y="51" width="140.675" height="43.7432" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="4" stdDeviation="2" flood-color="#000000" flood-opacity="0.25"></feDropShadow></filter></defs></svg></a>
<nav class="site-nav" style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; font-size: 15px; font-weight: 500">
<a href="#what" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; text-decoration: none; color: #3D3833">What you get</a>
<a href="#own" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; text-decoration: none; color: #3D3833">Why it's yours</a>
<a href="#how" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; text-decoration: none; color: #3D3833">How it works</a>
<a href="/pricing" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; text-decoration: none; color: #3D3833">Pricing</a>
<a id="navSignin" href="/app" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; text-decoration: none; color: #3D3833">Sign in</a>
<a id="navSignup" href="/app?add=shop" style="display: inline-flex; align-items: center; height: 44px; margin-left: 6px; padding: 0 20px; border-radius: 999px; background: #1C1917; color: #FFFFFF; font-weight: 600; text-decoration: none">Sign up</a>
</nav>
</header>

<main class="site-main" style="display: flex; flex-direction: column; gap: 0; padding: 0">

<section class="hero" style="width: 100%; max-width: 1224px; margin: 0 auto; box-sizing: border-box; padding: 0 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 32px 32px; isolation: isolate">
<div class="hero-copy" style="flex: 1 1 440px; max-width: 520px; min-width: 0; display: flex; flex-direction: column; gap: 0">
<button type="button" class="hero-what" style="align-self: flex-start; margin: 0 0 22px; display: inline-flex; align-items: center; gap: 9px; height: 36px; padding: 0 14px 0 6px; box-sizing: border-box; border: 1px solid #D2D2D7; border-radius: 999px; background: #FFFFFF; font-family: inherit; font-size: 14px; font-weight: 600; color: #1C1917; white-space: nowrap; cursor: pointer"><span aria-hidden="true" style="flex: none; width: 24px; height: 24px; border-radius: 50%; background: #1C1917; display: flex; align-items: center; justify-content: center"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.700 1.300v7.400L8.800 5z" fill="#FFFFFF"></path></svg></span>Quick intro<span style="font-weight: 500; color: #6F6860">19s</span></button>
<h1 style="margin: 0; font-size: clamp(44px, 6vw, 78px); line-height: 0.96; font-weight: 700; letter-spacing: -0.045em; max-width: 5.1em">One name. Really you.</h1>
<p style="margin: 30px 0 0; font-size: clamp(18px, 2.3vw, 20px); line-height: 1.43; color: #4A443E; max-width: 24em">A keyname like <span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 0.92em; font-weight: 500; color: #1C1917">alice@bitcoin</span> is your permanent address online. Whatever platforms come and go, people can always find the real you.</p>
<label for="lookup" style="margin: 36px 0 0; font-size: 14px; font-weight: 600; color: #6F6860">Look up a keyname, or register yours</label>
<div class="hero-form" role="search" style="margin: 10px 0 0; width: 500px; max-width: 100%; display: flex; align-items: center; gap: 14px; height: 64px; padding: 0 8px 0 22px; box-sizing: border-box; background: #FFFFFF; border: 1px solid #D2D2D7; border-radius: 999px">
<canvas class="hf-seal" aria-hidden="true"></canvas>
<svg aria-hidden="true" width="24" height="24" viewBox="0 0 195 195" style="flex: 0 0 24px; color: #1C1917; --sw: 15"><use href="#ka-km"></use></svg>
<span aria-hidden="true" style="flex: 0 0 1px; width: 1px; height: 24px; background: #D2D2D7"></span>
<input id="lookup" type="text" placeholder="alice@bitcoin" autocomplete="off" autocapitalize="none" spellcheck="false" style="flex: 1 1 auto; min-width: 0; height: 44px; border: 0; outline: 0; background: transparent; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 17px; color: #1C1917">
<button type="button" data-go="1" aria-label="Look up" style="flex: 0 0 48px; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; background: #1C1917; color: #FFFFFF; display: flex; align-items: center; justify-content: center; cursor: pointer"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></button>
</div>
<div class="hero-try" style="margin: 14px 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; font-size: 14px; color: #6F6860">Try a real one:<a href="#lookup" data-pick="buffrr@bitcoin" style="display: inline-flex; align-items: center; height: 36px; padding: 0 14px; border-radius: 999px; background: transparent; border: 1px solid #D2D2D7; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 14px; font-weight: 500; color: #1C1917; text-decoration: none">buffrr@bitcoin</a><a href="#lookup" data-pick="mike@bitcoin" style="display: inline-flex; align-items: center; height: 36px; padding: 0 14px; border-radius: 999px; background: transparent; border: 1px solid #D2D2D7; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 14px; font-weight: 500; color: #1C1917; text-decoration: none">mike@bitcoin</a></div>
<p class="hero-pass" style="margin: 26px 0 0; display: flex; align-items: center; gap: 10px; font-size: 15px; color: #6F6860"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D2893A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex: 0 0 18px"><circle cx="8" cy="15.5" r="4.5"></circle><path d="M11.4 12.1L20 3.5M16.2 7.3l2.6 2.6"></path></svg>$25 once, no renewals. Sign up with a passkey.</p>
</div>

<div class="hero-stage" style="flex: 1 1 430px; min-width: 0; display: flex; flex-direction: column; gap: 0">
<div class="ka">
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <symbol id="ka-km" viewBox="0 0 195 195">
      <path d="M105.625 76.1241C105.625 87.1587 96.6803 96.1035 85.6461 96.1035C74.6116 96.1035 65.6664 87.1587 65.6664 76.1241C65.6664 65.0896 74.6116 56.1448 85.6461 56.1448C96.6803 56.1448 105.625 65.0896 105.625 76.1241Z"></path>
      <path d="M105.626 56.1428V84.1139C105.626 88.3531 107.31 92.4184 110.308 95.4162C113.305 98.4135 117.37 100.097 121.609 100.097C125.849 100.097 129.914 98.4135 132.912 95.4162C135.909 92.4184 137.593 88.3531 137.593 84.1139V76.1222C137.593 65.8481 134.546 55.8048 128.839 47.2622C123.13 38.7196 115.018 32.0615 105.526 28.1297C96.0336 24.198 85.589 23.1693 75.5124 25.1737C65.4353 27.1781 56.1794 32.1255 48.9148 39.3904C41.6498 46.6552 36.7024 55.9113 34.698 65.9879C32.6936 76.0645 33.7224 86.5091 37.6541 96.0012C41.5858 105.493 48.2439 113.606 56.7863 119.314C65.3289 125.022 75.3726 128.069 85.6467 128.069C103.228 128.069 112.02 131.266 122.409 141.655L128.802 148.048L104.827 172.024H152.778"></path>
    </symbol>
    <symbol id="ka-key" viewBox="0 0 100 100"><circle cx="30" cy="50" r="17"></circle><path d="M47 50h41M72 50v15M86 50v11"></path></symbol>
    <symbol id="ka-seal" viewBox="0 0 24 24">
      <rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="currentColor"></rect>
      <rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="currentColor" transform="rotate(45 12 12)"></rect>
      <path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="var(--tick,#fff)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path>
    </symbol>
    <symbol id="ka-chev" viewBox="0 0 12 8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></symbol>
  </defs>
</svg>
<div class="fit" data-ka="fit">
<div class="stage" role="img" aria-label="Public key characters swirl into a line that draws the keyname symbol. The symbol becomes the name alice@bitcoin, shown tied to its public key, then signed by alice: a short list of verified accounts. View proof is tapped and a proof card checks a post on X that names alice@bitcoin, and is stamped cross-verified. The profile then steps back among the smaller profiles of other keynames.">
      <div class="sway"><div class="scene" data-ka="scene">
        <div class="rig" data-ka="rig" aria-hidden="true">

          <div class="at ground"></div>

          <div class="at field"><canvas class="kfv" data-ka="fv"></canvas></div>

          <div class="at phone"><div class="bob"><div class="flip">
            <i class="edge" style="transform: translateZ(-2px)"></i><i class="edge" style="transform: translateZ(-4px)"></i><i class="edge" style="transform: translateZ(-6px)"></i><i class="edge" style="transform: translateZ(-8px)"></i><i class="edge" style="transform: translateZ(-10px)"></i><i class="edge" style="transform: translateZ(-12px)"></i><i class="edge" style="transform: translateZ(-14px)"></i>
            <div class="body"></div><div class="back"></div><i class="cam"></i><i class="key1"></i><i class="key2"></i><i class="key3"></i>
            <div class="ka-face">
<span class="kav" aria-hidden="true"><canvas class="pic" data-ka="av"></canvas><b>al</b></span>
              <h1 class="signed" aria-label="Signed with your keyname"><span><b>Signed</b> <b>with</b></span><span><b>your</b> <b>keyname</b></span></h1>

              <div class="pay">
                
                <span><b>Pay alice</b><small>Choose how to pay</small></span>
                <svg class="chev"><use href="#ka-chev"></use></svg>
              </div>

              <h2 class="lab">Signed by alice</h2>
              <h2 class="lab sec">Verified accounts</h2>
              <div class="group">
                <div class="acct">
                  
                  <b>Website</b><span class="val">example.com</span>
                  <svg class="sl"><use href="#ka-seal"></use></svg><svg class="chev"><use href="#ka-chev"></use></svg>
                </div>
                <div class="acct x">
                  
                  <b>X</b><span class="val">yourhandle</span>
                  <svg class="sl"><use href="#ka-seal"></use></svg><svg class="chev"><use href="#ka-chev"></use></svg>
                </div>
                <div class="xtra"><div class="xin">
                  <span class="btn"><svg class="arrow" viewBox="0 0 13 13"><path d="M3 10l7-7M4.5 3H10v5.5"></path></svg>Visit page</span>
                  <span class="btn vp" data-ka="vp"><svg class="mini"><use href="#ka-seal"></use></svg>View proof<i class="tap"></i></span>
                </div></div>
                <div class="acct">
                  
                  <b>Hacker News</b><span class="val">yourhandle</span>
                  <svg class="sl"><use href="#ka-seal"></use></svg><svg class="chev"><use href="#ka-chev"></use></svg>
                </div>
                <div class="acct">
                  
                  <b>GitHub</b><span class="val">yourhandle</span>
                  <svg class="sl"><use href="#ka-seal"></use></svg><svg class="chev"><use href="#ka-chev"></use></svg>
                </div>
              </div>


              <div class="kfree">
                <div class="st">Not registered yet</div>
                <p><b class="who">yourname@bitcoin</b> is available. It could be yours, with this avatar.</p>
                <button type="button" data-reg="1">Register this name</button>
                <small>$25 once. No renewals, ever.</small>
              </div>

              <div class="cast"></div>
              <i class="finger"></i>
            </div>
            <div class="kside">
              <div class="kface">
                <p class="klab"><span class="kl0" data-ka="l0">Public key</span></p>
                <canvas class="kcv" data-ka="cv"></canvas>
              </div>
            </div>
          </div></div></div>

          <div class="at pscrim"></div>
          <div class="at proofAt"><div class="bob"><div class="proof">
            
            <div class="pface">
              <div class="phead"><span class="ptag">Proof</span><span class="v0">Checking the post on X…</span><span class="v1">Cross-verified</span></div>
              <div class="post">
                <div class="pwho">
                  <span class="pav">Y</span>
                  <span><b>Your name</b><small>@yourhandle</small></span>
                  <span class="xt">x.com</span>
                </div>
                <p class="ptext"><mark>alice@bitcoin</mark> is my keyname.</p>
              </div>
              <ul class="checks">
                <li class="c1"><i></i>Post by @yourhandle names alice@bitcoin</li>
                <li class="c2"><i></i>alice@bitcoin names @yourhandle on X</li>
              </ul>
            </div>
            <div class="ka-stamp">
              <svg class="under"><use href="#ka-seal"></use></svg>
              <svg class="mid"><use href="#ka-seal"></use></svg>
              <svg><use href="#ka-seal"></use></svg>
            </div>
          </div></div></div>

          
          
          

        </div>
      </div></div>
    </div>
</div>
<button type="button" class="ka-cta" data-ka="cta" data-cta="1">Create your profile</button>
</div>
<div class="ka-ctl">
  <button type="button" class="pp" data-ka="pp" data-s="play" aria-label="Play">
    <svg class="i-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.2v11.6a.6.6 0 0 0 .92.5l9-5.8a.6.6 0 0 0 0-1L4.92 1.7A.6.6 0 0 0 4 2.2z"></path></svg>
    <svg class="i-pause" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.6" height="12" rx="1"></rect><rect x="9.4" y="2" width="3.6" height="12" rx="1"></rect></svg>
    <svg class="i-replay" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5a5.5 5.5 0 1 0 5.3 7H11.6a3.9 3.9 0 1 1-1-4.1L8.9 7.1h4.6V2.5l-1.8 1.8A5.5 5.5 0 0 0 8 2.5z"></path></svg>
  </button>
  <ol aria-label="Jump to a part of the animation">
    <li><button type="button" data-ka="b0" aria-label="Key" title="Key"><i></i></button></li>
    <li><button type="button" data-ka="b1" aria-label="Name" title="Name"><i></i></button></li>
    <li><button type="button" data-ka="b2" aria-label="Profile" title="Profile"><i></i></button></li>
    <li><button type="button" data-ka="b3" aria-label="Proof" title="Proof"><i></i></button></li>
    <li><button type="button" data-ka="b4" aria-label="Verified" title="Verified"><i></i></button></li>
  </ol>
  <span class="ka-how">How it works · 19s</span>
</div>
</div>
</section>

<section class="mh" data-f="pay" id="what" style="width: 100%; box-sizing: border-box; padding: clamp(72px, 8vw, 112px) 0">
<div class="mh-two">

<div class="mh-art">
<div class="pc">
  <div class="pc-head">
    <canvas class="pc-av" width="228" height="228" role="img" aria-label="The avatar of the name in the field"></canvas>
    <p class="pc-name"><span data-t="l">alice</span><i>@</i>bitcoin</p>
    <p class="pc-sov"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#2FA870"></rect><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#2FA870" transform="rotate(45 12 12)"></rect><path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path></svg><span>Sovereign</span></p>
  </div>

  <div class="pc-sec" data-sec="pay" data-pick="pay">
    <div class="pc-row" data-mh="payrow"><b data-t="pay">Pay alice</b><span>Choose how to pay</span><svg class="chr" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg></div>
    <div class="pc-more x-pay"><div class="pc-inner"><div class="pc-list">
      <div class="pm"><b>Bitcoin</b><code>bc1qexample…</code><span class="cp"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
      <div class="pm"><b>Lightning</b><code>lno1example…</code><span class="cp"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
      <div class="pm"><b>Silent Payments</b><code>sp1qexample…</code><span class="cp"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
      <div class="pm"><b>Liquid</b><code>lq1qexample…</code><span class="cp"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
      <div class="pm"><b>Ark</b><code>ark1example…</code><span class="cp"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
    </div></div></div>
  </div>

  <div class="pc-sec" data-sec="soc" data-pick="soc">
    <h4>Verified accounts</h4>
    <div class="pc-group">
      <div class="pc-line" data-mh="xrow"><b>X</b><span>yourhandle</span><svg class="bdg" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A"></rect><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A" transform="rotate(45 12 12)"></rect><path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path></svg><svg class="chv" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg></div>
      <div class="pc-more x-acts"><div class="pc-inner"><div class="pc-btns"><span><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16L17 7M9.500 7H17v7.500"></path></svg>Visit page</span><span data-mh="vp"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"></circle><path d="M7.5 12.2l3 3 6-6.400" fill="none" stroke="var(--row)" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"></path></svg>View proof</span></div></div></div>
      <div class="pc-line"><b>GitHub</b><span>yourhandle</span><svg class="bdg" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A"></rect><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A" transform="rotate(45 12 12)"></rect><path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path></svg><svg class="chv" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg></div>
      <div class="pc-more x-soc"><div class="pc-inner">
        <div class="pc-line"><b>Nostr</b><code>npub1example…</code><svg class="bdg" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A"></rect><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A" transform="rotate(45 12 12)"></rect><path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path></svg><svg class="chv" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg></div>
        <div class="pc-line"><b>Telegram</b><span>@yourhandle</span><svg class="bdg" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A"></rect><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A" transform="rotate(45 12 12)"></rect><path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path></svg><svg class="chv" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg></div>
      </div></div>
    </div>
  </div>

  <div class="pc-sec" data-sec="key" data-pick="key">
    <h4>Keys</h4>
    <div class="pc-group">
      <div class="pc-line"><b>PGP</b><code data-scr="7A3F 9C21 04D8 5B6E E4B8">7A3F 9C21 04D8 5B6E E4B8</code><span class="go"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
      <div class="pc-more x-key"><div class="pc-inner">
        <div class="pc-line"><b>SSH</b><code data-scr="SHA256:u1XqLm3v…9fKd">SHA256:u1XqLm3v…9fKd</code><span class="go"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
        <div class="pc-line"><b>age</b><code data-scr="age1qyl8x4c2…m0p7xk">age1qyl8x4c2…m0p7xk</code><span class="go"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
        <div class="pc-line"><b>DID</b><code data-scr="did:key:z6Mkp3…Wq3">did:key:z6Mkp3…Wq3</code><span class="go"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg></span></div>
      </div></div>
    </div>
  </div>

  <div class="pc-sec" data-sec="site" data-pick="site">
    <h4>Site</h4>
    <div class="pc-group">
      <div class="pc-line"><b>Website</b><span>example.com</span><span class="go"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16L17 7M9.500 7H17v7.500"></path></svg></span></div>
      <div class="pc-more x-site"><div class="pc-inner">
        <div class="pc-line"><b>Note</b><span data-type="A short note from you.">A short note from you.</span></div>
        <div class="pc-line"><b>Tor</b><code>example…onion</code><span class="go"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16L17 7M9.500 7H17v7.500"></path></svg></span></div>
        <div class="pc-line"><b>Hyper</b><code>hyper://example…</code><span class="go"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16L17 7M9.500 7H17v7.500"></path></svg></span></div>
      </div></div>
    </div>
  </div>

  <div class="pc-scrim"></div>
  <div class="pc-proof" aria-hidden="true">
    <div class="pf">
      <div class="pf-head"><span class="pf-tag">Proof</span><span class="pf-v0">Checking the post on X…</span><span class="pf-v1">Cross-verified</span></div>
      <div class="pf-post">
        <div class="pf-who"><span class="pf-pic">Y</span><span><b>Your name</b><small>@yourhandle</small></span><span class="pf-xt">x.com</span></div>
        <p class="pf-text"><mark data-t="full">alice@bitcoin</mark> is my keyname.</p>
      </div>
      <ul class="pf-checks">
        <li class="c1"><i></i><span>Post by @yourhandle names <span data-t="full">alice@bitcoin</span></span></li>
        <li class="c2"><i></i><span><span data-t="full">alice@bitcoin</span> names @yourhandle on X</span></li>
      </ul>
    </div>
    <div class="pf-stamp"><svg class="under" aria-hidden="true" width="56" height="56" viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#9C4508"></rect><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#9C4508" transform="rotate(45 12 12)"></rect><path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="none" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path></svg><svg class="mid" aria-hidden="true" width="56" height="56" viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#B9530C"></rect><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#B9530C" transform="rotate(45 12 12)"></rect><path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="none" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path></svg><svg aria-hidden="true" width="56" height="56" viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A"></rect><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="#E66C1A" transform="rotate(45 12 12)"></rect><path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path></svg></div>
  </div>
  <i class="pc-finger" aria-hidden="true"></i>
</div>

<div class="tn">
  <span>Tint</span>
  <input class="tn-hue" type="range" min="0" max="359" step="1" aria-label="Tint hue">
  <input class="tn-str" type="range" min="0" max="100" step="1" aria-label="Tint strength">
  <button type="button" class="tn-match" aria-pressed="true">Match avatar</button>
</div>
</div>

<div class="mh-copy">
  <p class="mh-eye">Your profile</p>
  <h2>Make yourself at home.</h2>
  <p class="mh-lead">Your accounts, payments, keys, and website. All in one place, just how you like it.</p>
  <label class="mh-field"><span>See it with your name</span>
    <div class="mh-in"><input id="mh-name" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="24" placeholder="alice" aria-label="Your name"><em>@bitcoin</em></div>
  </label>
  <div class="mh-fts">
    <button type="button" class="ft" data-pick="pay" aria-pressed="false"><span class="ft-i" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M13.500 2L5 13.500h5.500L9.500 22 19 10h-6z"></path></svg></span><span class="ft-t"><b>Get paid</b><span>People pay you by name, straight to your own wallet.</span></span></button>
    <button type="button" class="ft" data-pick="soc" aria-pressed="false"><span class="ft-i" aria-hidden="true">@</span><span class="ft-t"><b>Your socials</b><span>Every account you have in one place, each one proven to be yours.</span></span></button>
    <button type="button" class="ft" data-pick="key" aria-pressed="false"><span class="ft-i" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"></circle><path d="M11 12l8.500-8.500M16 7l3 3"></path></svg></span><span class="ft-t"><b>Your keys</b><span>Publish the public keys people need to verify you, encrypt to you, or let you in.</span></span></button>
    <button type="button" class="ft" data-pick="site" aria-pressed="false"><span class="ft-i" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c3 3.200 3 14.800 0 18M12 3c-3 3.200-3 14.800 0 18"></path></svg></span><span class="ft-t"><b>Your site</b><span>A website, a note, or anything else you want people to find.</span></span></button>
  </div>
  <a class="mh-cta" href="#lookup" data-call="1">Check your name<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a>
</div>

</div>
</section>

<section id="open" style="width: 100%; box-sizing: border-box; padding: clamp(72px, 8vw, 112px) 0; background: #FFFFFF; color: #1C1917">
<div style="width: 100%; max-width: 1176px; margin: 0 auto; box-sizing: border-box; padding: 0 20px; display: flex; flex-direction: column; gap: 48px">
<div style="max-width: 680px; display: flex; flex-direction: column; gap: 14px">
<p style="margin: 0; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #6E6E73">Open protocol</p>
<h2 style="margin: 0; font-size: clamp(34px, 4.6vw, 56px); line-height: 1.02; font-weight: 700; letter-spacing: -0.045em; text-wrap: balance">More than a pretty page.</h2>
<p style="margin: 6px 0 0; font-size: 18px; line-height: 1.5; color: #3A3A3C">Your name works beyond nacho. Your records are signed with your keys and published to open relays, not kept on our servers, so any app can read them. nacho.io is just one way to look.</p>
<p style="margin: 0; font-size: 16px; line-height: 1.5; color: #3A3A3C">Built on the open Spaces protocol. <a href="https://spacesprotocol.org" style="font-weight: 600; color: #1C1917">Read how it works</a></p>
</div>
<div style="display: flex; flex-direction: column; align-items: center; font-family: 'Onest', Inter, system-ui, sans-serif">
<div class="nk-src" style="max-width: 100%; box-sizing: border-box; display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 24px 8px 8px; border-radius: 999px; background: #000000; color: #FFFFFF">
<svg aria-hidden="true" width="40" height="40" style="flex: 0 0 40px"><use href="#nk-av"></use></svg>
<span style="min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px"><strong style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 16px; font-weight: 700; letter-spacing: -0.02em">alice@bitcoin</strong><span style="font-size: 15px; color: #B4B4BE">signed records on open relays</span></span>
</div>
<svg aria-hidden="true" class="nk-lines" viewBox="0 0 900 80" preserveAspectRatio="none" fill="none" stroke="#000000" stroke-width="1.500" stroke-linecap="round" style="display: block; width: 100%; height: 76px"><path d="M450 0 C 450 50, 144 30, 144 80" vector-effect="non-scaling-stroke"></path><path d="M450 0 L 450 80" vector-effect="non-scaling-stroke"></path><path d="M450 0 C 450 50, 756 30, 756 80" vector-effect="non-scaling-stroke"></path></svg>
<ul class="nk-readers" style="list-style: none; margin: 0; padding: 0; align-self: stretch; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 24px">
<li style="min-width: 0; display: flex; flex-direction: column; gap: 16px">
<div style="flex: 1 1 auto; min-width: 0; box-sizing: border-box; min-height: 328px; border-radius: 28px; overflow: hidden; background: #131316; color: #FFFFFF; display: flex; flex-direction: column">
<div style="box-sizing: border-box; display: flex; align-items: center; gap: 12px; height: 52px; padding: 0 16px; background: #232328">
<span aria-hidden="true" style="flex: none; display: inline-flex; gap: 6px"><i style="width: 10px; height: 10px; border-radius: 50%; background: rgba(255, 255, 255, 0.24)"></i><i style="width: 10px; height: 10px; border-radius: 50%; background: rgba(255, 255, 255, 0.24)"></i><i style="width: 10px; height: 10px; border-radius: 50%; background: rgba(255, 255, 255, 0.24)"></i></span>
<span style="flex: 1 1 auto; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 7px; height: 30px; padding: 0 12px; border-radius: 999px; background: rgba(255, 255, 255, 0.09); font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12.500px; font-weight: 500; color: #E8E8EC; white-space: nowrap; overflow: hidden"><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9A9AA4" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" style="flex: 0 0 12px"><rect x="5" y="11" width="14" height="9" rx="2.500"></rect><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"></path></svg>nacho.io/alice@bitcoin</span>
<span aria-hidden="true" style="flex: 0 0 42px"></span>
</div>
<div style="flex: 1 1 auto; box-sizing: border-box; padding: 22px 16px 16px; display: flex; flex-direction: column; align-items: center">
<svg aria-hidden="true" width="56" height="56" style="flex: 0 0 56px"><use href="#nk-av"></use></svg>
<span style="margin-top: 12px; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 19px; font-weight: 700; letter-spacing: -0.02em">alice@bitcoin</span>
<span style="margin-top: 4px; font-size: 13px; font-weight: 600; color: #56D394">Sovereign</span>
<div style="align-self: stretch; margin-top: auto; padding: 2px 16px; border-radius: 20px; background: #1C1C21; display: flex; flex-direction: column">
<span style="display: flex; align-items: center; gap: 12px; height: 50px"><b style="font-size: 16px; font-weight: 600; letter-spacing: -0.012em">X</b><span style="margin-left: auto; font-size: 15px; color: #8D8D96">@yourhandle</span><svg aria-hidden="true" width="22" height="22" style="flex: 0 0 22px; color: #E66C1A; --tick: #FFFFFF"><use href="#ka-seal"></use></svg></span>
<span style="display: flex; align-items: center; gap: 12px; height: 50px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1)"><b style="font-size: 16px; font-weight: 600; letter-spacing: -0.012em">GitHub</b><span style="margin-left: auto; font-size: 15px; color: #8D8D96">yourhandle</span><svg aria-hidden="true" width="22" height="22" style="flex: 0 0 22px; color: #E66C1A; --tick: #FFFFFF"><use href="#ka-seal"></use></svg></span>
</div>
</div>
</div>
<span style="font-size: 16px; font-weight: 600; letter-spacing: -0.012em; color: #1C1917">In a browser</span>
</li>
<li style="min-width: 0; display: flex; flex-direction: column; gap: 16px">
<div style="flex: 1 1 auto; min-width: 0; box-sizing: border-box; min-height: 328px; border-radius: 28px; overflow: hidden; background: #000000; color: #FFFFFF; display: flex; flex-direction: column; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 13.500px; font-weight: 500">
<div style="flex: 1 1 auto; box-sizing: border-box; padding: 24px 22px 20px; display: flex; flex-direction: column">
<span style="color: #FFFFFF">$ resolve alice@bitcoin<span aria-hidden="true" class="blink">█</span></span>
<span style="margin-top: 14px; display: flex; flex-direction: column">
<span style="display: flex; align-items: center; gap: 8px; height: 44px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14)"><span style="flex: 0 0 76px; color: #9A9AA4">x</span><span>@yourhandle</span><svg aria-hidden="true" width="18" height="18" style="flex: 0 0 18px; margin-left: auto; color: #E66C1A; --tick: #FFFFFF"><use href="#ka-seal"></use></svg></span>
<span style="display: flex; align-items: center; gap: 8px; height: 44px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14)"><span style="flex: 0 0 76px; color: #9A9AA4">nostr</span><span>npub1example…</span><svg aria-hidden="true" width="18" height="18" style="flex: 0 0 18px; margin-left: auto; color: #E66C1A; --tick: #FFFFFF"><use href="#ka-seal"></use></svg></span>
<span style="display: flex; align-items: center; gap: 8px; height: 44px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14)"><span style="flex: 0 0 76px; color: #9A9AA4">website</span><span>example.com</span><svg aria-hidden="true" width="18" height="18" style="flex: 0 0 18px; margin-left: auto; color: #E66C1A; --tick: #FFFFFF"><use href="#ka-seal"></use></svg></span>
</span>
<span style="margin-top: auto; padding-top: 14px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14); color: #56D394">[ sovereign ] 3 proofs checked</span>
</div>
</div>
<span style="font-family: 'Onest', Inter, system-ui, sans-serif; font-size: 16px; font-weight: 600; letter-spacing: -0.012em; color: #1C1917">In a terminal</span>
</li>
<li style="min-width: 0; display: flex; flex-direction: column; gap: 16px">
<div style="flex: 1 1 auto; min-width: 0; box-sizing: border-box; min-height: 328px; padding: 24px; border: 1.500px dashed #8E8E93; border-radius: 28px; background: #FFFFFF; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center">
<span aria-hidden="true" style="width: 52px; height: 52px; border-radius: 50%; background: #000000; display: flex; align-items: center; justify-content: center"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.200" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg></span>
<span style="margin-top: 4px; font-size: 19px; font-weight: 700; letter-spacing: -0.02em; color: #1C1917">Your app here</span>
<span style="max-width: 220px; font-size: 14.500px; line-height: 1.45; color: #3A3A3C">A wallet, a chat app, a bot. Anyone can read these pages.</span>
</div>
<span style="font-size: 16px; font-weight: 600; letter-spacing: -0.012em; color: #1C1917">In your app</span>
</li>
</ul>
<a href="#lookup" data-call="1" style="margin-top: 40px; display: inline-flex; align-items: center; gap: 10px; height: 52px; padding: 0 22px; border-radius: 999px; background: #1C1917; color: #FFFFFF; font-size: 16px; font-weight: 600; text-decoration: none">Check your name<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a>
</div>
</div>
</section>

<section id="verified" style="width: 100%; box-sizing: border-box; padding: clamp(72px, 8vw, 112px) 0; background: #000000; color: #FFFFFF">
<div class="nk-two nk-flip" style="width: 100%; max-width: 1176px; margin: 0 auto; box-sizing: border-box; padding: 0 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 56px 72px">
<div style="flex: 1 1 400px; max-width: 480px; min-width: 0; display: flex; flex-direction: column; gap: 14px">
<p style="margin: 0; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #9A9AA4">Proof</p>
<h2 style="margin: 0; font-size: clamp(34px, 4.6vw, 56px); line-height: 1.02; font-weight: 700; letter-spacing: -0.045em; text-wrap: balance">Proof, not just links.</h2>
<p style="margin: 6px 0 0; font-size: 18px; line-height: 1.5; color: #C7C7CC">Anyone can type a username onto a page. Here an account shows as verified only when it points back at you.</p>
</div>
<div class="nk-art" style="flex: 1 1 460px; max-width: 564px; min-width: 0; display: flex; flex-direction: column; font-family: 'Onest', Inter, system-ui, sans-serif">
<div style="box-sizing: border-box; padding: 20px; border-radius: 28px; background: #131316; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.26); display: flex; flex-direction: column; gap: 16px">
<div style="display: flex; align-items: center; gap: 12px; padding: 0 4px">
<svg aria-hidden="true" width="44" height="44" style="flex: 0 0 44px"><use href="#nk-av"></use></svg>
<div style="min-width: 0; display: flex; flex-direction: column; gap: 4px"><span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 19px; font-weight: 700; letter-spacing: -0.02em; color: #FFFFFF">alice@bitcoin</span><span style="font-size: 13px; font-weight: 600; color: #56D394">Sovereign</span></div>
</div>
<div style="display: flex; align-items: center; gap: 12px; height: 60px; padding: 0 18px; border-radius: 20px; background: #1C1C21"><b style="font-size: 17.500px; font-weight: 600; letter-spacing: -0.012em">X</b><span style="margin-left: auto; font-size: 16px; color: #8D8D96">@yourhandle</span><span class="nk-pop" aria-hidden="true" style="flex: 0 0 26px; display: inline-flex"><svg width="26" height="26" style="color: #E66C1A; --tick: #FFFFFF"><use href="#ka-seal"></use></svg></span></div>
</div>
<div class="nk-link" style="display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px; padding: 12px 24px">
<div style="justify-self: start; display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; color: #C7C7CC"><svg aria-hidden="true" width="16" height="64" viewBox="0 0 16 64" fill="none" stroke="#FFFFFF" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" style="flex: 0 0 16px"><path class="nk-a1" pathLength="1" d="M8 2v59"></path><path class="nk-h1" d="M2.500 55L8 61.500 13.500 55"></path></svg><span class="nk-l1">lists @yourhandle</span></div>
<div style="position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px"><span class="nk-ring" aria-hidden="true"></span><span class="nk-pop" aria-hidden="true" style="display: inline-flex"><svg class="nk-seal" width="56" height="56" style="color: #E66C1A; --tick: #FFFFFF; filter: drop-shadow(0 8px 20px rgba(230, 108, 26, 0.45))"><use href="#ka-seal"></use></svg></span><span class="nk-agree nk-l3" style="font-size: 12.500px; font-weight: 600; color: #9A9AA4; white-space: nowrap">Both sides agree</span></div>
<div style="justify-self: end; display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; color: #C7C7CC"><span class="nk-l2">points back</span><svg aria-hidden="true" width="16" height="64" viewBox="0 0 16 64" fill="none" stroke="#FFFFFF" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" style="flex: 0 0 16px"><path class="nk-a2" pathLength="1" d="M8 62V3"></path><path class="nk-h2" d="M2.500 9L8 2.500 13.500 9"></path></svg></div>
</div>
<div style="box-sizing: border-box; padding: 14px; border-radius: 28px; background: linear-gradient(180deg, rgba(46, 46, 50, 0.97), rgba(25, 25, 28, 0.98)); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.34); color: #F2F2F5">
<div style="box-sizing: border-box; padding: 14px; border-radius: 20px; background: rgba(255, 255, 255, 0.07); border: 1px solid rgba(255, 255, 255, 0.1); display: flex; flex-direction: column; gap: 12px">
<div style="display: flex; align-items: center; gap: 10px"><span aria-hidden="true" style="flex: 0 0 32px; height: 32px; border-radius: 50%; background: rgba(255, 255, 255, 0.14); color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 13.500px; font-weight: 700">Y</span><span style="display: flex; flex-direction: column"><b style="font-size: 15.500px; font-weight: 700; line-height: 1.2; color: #FFFFFF">Your name</b><span style="font-size: 13px; line-height: 1.3; color: #9A9AA4">@yourhandle</span></span><span style="margin-left: auto; font-size: 13px; font-weight: 500; color: #8D8D96">x.com</span></div>
<p style="margin: 0; font-size: 17.500px; line-height: 1.55; letter-spacing: -0.005em; color: rgba(255, 255, 255, 0.84)"><span style="font-weight: 600; color: #6FB6FF">alice@bitcoin</span> is my keyname.</p>
</div>
</div>
<div class="nk-fake" style="margin-top: 20px; box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; min-height: 60px; padding: 12px 18px; border-radius: 20px; border: 1px dashed rgba(255, 255, 255, 0.3); font-size: 15px; color: #9A9AA4">
<span aria-hidden="true" style="flex: 0 0 30px; height: 30px; border-radius: 50%; background: rgba(255, 255, 255, 0.1); color: #9A9AA4; display: flex; align-items: center; justify-content: center"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg></span>
<span><strong style="font-weight: 600; color: #FFFFFF">@yourhandle_real</strong> says it's alice too.</span>
<span style="margin-left: auto; font-weight: 600; color: #C7C7CC">No proof. Not verified.</span>
</div>
</div>
</div>
</section>

<section id="own" style="width: 100%; box-sizing: border-box; padding: clamp(72px, 8vw, 112px) 0; background: #FFFFFF; color: #1C1917">
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="nkav-bg" gradientUnits="userSpaceOnUse" x1="50.00" y1="0.00" x2="50.00" y2="100.00"><stop offset="0" stop-color="#fc8dc8"></stop><stop offset="1" stop-color="#da4147"></stop></linearGradient><radialGradient id="nkav-sheen" gradientUnits="userSpaceOnUse" cx="30" cy="22" r="80"><stop offset="0" stop-color="#fff" stop-opacity="0.34"></stop><stop offset="0.55" stop-color="#fff" stop-opacity="0"></stop></radialGradient><radialGradient id="nkav-glow" gradientUnits="userSpaceOnUse" cx="50" cy="50" r="15"><stop offset="0" stop-color="#fff" stop-opacity="0.95"></stop><stop offset="0.4" stop-color="#fff" stop-opacity="0.7"></stop><stop offset="1" stop-color="#fff" stop-opacity="0"></stop></radialGradient><radialGradient id="nkav-vig" gradientUnits="userSpaceOnUse" cx="50" cy="50" r="50"><stop offset="0.68" stop-color="#000" stop-opacity="0"></stop><stop offset="1" stop-color="#000" stop-opacity="0.12"></stop></radialGradient><symbol id="nk-av" viewBox="0 0 100 100"><path d="M50.00 5.20L51.97 4.95L54.00 4.27L56.13 3.40L58.35 2.63L60.59 2.25L62.73 2.48L64.71 3.36L66.45 4.80L67.99 6.58L69.40 8.40L70.82 10.00L72.40 11.20L74.23 11.97L76.33 12.40L78.61 12.71L80.92 13.15L83.04 13.94L84.79 15.21L86.06 16.96L86.85 19.08L87.29 21.39L87.60 23.67L88.03 25.77L88.80 27.60L90.00 29.18L91.60 30.60L93.42 32.01L95.20 33.55L96.64 35.29L97.52 37.27L97.75 39.41L97.37 41.65L96.60 43.87L95.73 46.00L95.05 48.03L94.80 50.00L95.05 51.97L95.73 54.00L96.60 56.13L97.37 58.35L97.75 60.59L97.52 62.73L96.64 64.71L95.20 66.45L93.42 67.99L91.60 69.40L90.00 70.82L88.80 72.40L88.03 74.23L87.60 76.33L87.29 78.61L86.85 80.92L86.06 83.04L84.79 84.79L83.04 86.06L80.92 86.85L78.61 87.29L76.33 87.60L74.23 88.03L72.40 88.80L70.82 90.00L69.40 91.60L67.99 93.42L66.45 95.20L64.71 96.64L62.73 97.52L60.59 97.75L58.35 97.37L56.13 96.60L54.00 95.73L51.97 95.05L50.00 94.80L48.03 95.05L46.00 95.73L43.87 96.60L41.65 97.37L39.41 97.75L37.27 97.52L35.29 96.64L33.55 95.20L32.01 93.42L30.60 91.60L29.18 90.00L27.60 88.80L25.77 88.03L23.67 87.60L21.39 87.29L19.08 86.85L16.96 86.06L15.21 84.79L13.94 83.04L13.15 80.92L12.71 78.61L12.40 76.33L11.97 74.23L11.20 72.40L10.00 70.82L8.40 69.40L6.58 67.99L4.80 66.45L3.36 64.71L2.48 62.73L2.25 60.59L2.63 58.35L3.40 56.13L4.27 54.00L4.95 51.97L5.20 50.00L4.95 48.03L4.27 46.00L3.40 43.87L2.63 41.65L2.25 39.41L2.48 37.27L3.36 35.29L4.80 33.55L6.58 32.01L8.40 30.60L10.00 29.18L11.20 27.60L11.97 25.77L12.40 23.67L12.71 21.39L13.15 19.08L13.94 16.96L15.21 15.21L16.96 13.94L19.08 13.15L21.39 12.71L23.67 12.40L25.77 11.97L27.60 11.20L29.18 10.00L30.60 8.40L32.01 6.58L33.55 4.80L35.29 3.36L37.27 2.48L39.41 2.25L41.65 2.63L43.87 3.40L46.00 4.27L48.03 4.95Z" fill="url(#nkav-bg)"></path><path d="M50.00 5.20L51.97 4.95L54.00 4.27L56.13 3.40L58.35 2.63L60.59 2.25L62.73 2.48L64.71 3.36L66.45 4.80L67.99 6.58L69.40 8.40L70.82 10.00L72.40 11.20L74.23 11.97L76.33 12.40L78.61 12.71L80.92 13.15L83.04 13.94L84.79 15.21L86.06 16.96L86.85 19.08L87.29 21.39L87.60 23.67L88.03 25.77L88.80 27.60L90.00 29.18L91.60 30.60L93.42 32.01L95.20 33.55L96.64 35.29L97.52 37.27L97.75 39.41L97.37 41.65L96.60 43.87L95.73 46.00L95.05 48.03L94.80 50.00L95.05 51.97L95.73 54.00L96.60 56.13L97.37 58.35L97.75 60.59L97.52 62.73L96.64 64.71L95.20 66.45L93.42 67.99L91.60 69.40L90.00 70.82L88.80 72.40L88.03 74.23L87.60 76.33L87.29 78.61L86.85 80.92L86.06 83.04L84.79 84.79L83.04 86.06L80.92 86.85L78.61 87.29L76.33 87.60L74.23 88.03L72.40 88.80L70.82 90.00L69.40 91.60L67.99 93.42L66.45 95.20L64.71 96.64L62.73 97.52L60.59 97.75L58.35 97.37L56.13 96.60L54.00 95.73L51.97 95.05L50.00 94.80L48.03 95.05L46.00 95.73L43.87 96.60L41.65 97.37L39.41 97.75L37.27 97.52L35.29 96.64L33.55 95.20L32.01 93.42L30.60 91.60L29.18 90.00L27.60 88.80L25.77 88.03L23.67 87.60L21.39 87.29L19.08 86.85L16.96 86.06L15.21 84.79L13.94 83.04L13.15 80.92L12.71 78.61L12.40 76.33L11.97 74.23L11.20 72.40L10.00 70.82L8.40 69.40L6.58 67.99L4.80 66.45L3.36 64.71L2.48 62.73L2.25 60.59L2.63 58.35L3.40 56.13L4.27 54.00L4.95 51.97L5.20 50.00L4.95 48.03L4.27 46.00L3.40 43.87L2.63 41.65L2.25 39.41L2.48 37.27L3.36 35.29L4.80 33.55L6.58 32.01L8.40 30.60L10.00 29.18L11.20 27.60L11.97 25.77L12.40 23.67L12.71 21.39L13.15 19.08L13.94 16.96L15.21 15.21L16.96 13.94L19.08 13.15L21.39 12.71L23.67 12.40L25.77 11.97L27.60 11.20L29.18 10.00L30.60 8.40L32.01 6.58L33.55 4.80L35.29 3.36L37.27 2.48L39.41 2.25L41.65 2.63L43.87 3.40L46.00 4.27L48.03 4.95Z" fill="url(#nkav-sheen)"></path><g transform="translate(50 50) scale(0.84) translate(-50 -50)"><ellipse cx="50" cy="34" rx="17" ry="17" transform="rotate(9.00 50 50) rotate(24 50 34)" fill="#fff" fill-opacity="0.32" stroke="#fff" stroke-opacity="0.4" stroke-width="0.6"></ellipse><ellipse cx="50" cy="34" rx="17" ry="17" transform="rotate(81.00 50 50) rotate(24 50 34)" fill="#fff" fill-opacity="0.32" stroke="#fff" stroke-opacity="0.4" stroke-width="0.6"></ellipse><ellipse cx="50" cy="34" rx="17" ry="17" transform="rotate(153.00 50 50) rotate(24 50 34)" fill="#fff" fill-opacity="0.32" stroke="#fff" stroke-opacity="0.4" stroke-width="0.6"></ellipse><ellipse cx="50" cy="34" rx="17" ry="17" transform="rotate(225.00 50 50) rotate(24 50 34)" fill="#fff" fill-opacity="0.32" stroke="#fff" stroke-opacity="0.4" stroke-width="0.6"></ellipse><ellipse cx="50" cy="34" rx="17" ry="17" transform="rotate(297.00 50 50) rotate(24 50 34)" fill="#fff" fill-opacity="0.32" stroke="#fff" stroke-opacity="0.4" stroke-width="0.6"></ellipse></g><path d="M74.45 16.47A41.5 41.5 0 0 1 78.12 19.48" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M85.42 28.38A41.5 41.5 0 0 1 87.66 32.56" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M91.47 51.70A41.5 41.5 0 0 1 91.00 56.42" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M87.66 67.44A41.5 41.5 0 0 1 85.42 71.62" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M78.12 80.52A41.5 41.5 0 0 1 74.45 83.53" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M64.30 88.96A41.5 41.5 0 0 1 43.58 91.00" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M19.48 78.12A41.5 41.5 0 0 1 16.47 74.45" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M11.04 64.30A41.5 41.5 0 0 1 9.66 59.76" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M8.53 48.30A41.5 41.5 0 0 1 9.00 43.58" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M12.34 32.56A41.5 41.5 0 0 1 14.58 28.38" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><path d="M43.58 9.00A41.5 41.5 0 0 1 48.30 8.53" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.6" stroke-linecap="round"></path><circle cx="50" cy="50" r="15" fill="url(#nkav-glow)"></circle><path d="M50.00 5.20L51.97 4.95L54.00 4.27L56.13 3.40L58.35 2.63L60.59 2.25L62.73 2.48L64.71 3.36L66.45 4.80L67.99 6.58L69.40 8.40L70.82 10.00L72.40 11.20L74.23 11.97L76.33 12.40L78.61 12.71L80.92 13.15L83.04 13.94L84.79 15.21L86.06 16.96L86.85 19.08L87.29 21.39L87.60 23.67L88.03 25.77L88.80 27.60L90.00 29.18L91.60 30.60L93.42 32.01L95.20 33.55L96.64 35.29L97.52 37.27L97.75 39.41L97.37 41.65L96.60 43.87L95.73 46.00L95.05 48.03L94.80 50.00L95.05 51.97L95.73 54.00L96.60 56.13L97.37 58.35L97.75 60.59L97.52 62.73L96.64 64.71L95.20 66.45L93.42 67.99L91.60 69.40L90.00 70.82L88.80 72.40L88.03 74.23L87.60 76.33L87.29 78.61L86.85 80.92L86.06 83.04L84.79 84.79L83.04 86.06L80.92 86.85L78.61 87.29L76.33 87.60L74.23 88.03L72.40 88.80L70.82 90.00L69.40 91.60L67.99 93.42L66.45 95.20L64.71 96.64L62.73 97.52L60.59 97.75L58.35 97.37L56.13 96.60L54.00 95.73L51.97 95.05L50.00 94.80L48.03 95.05L46.00 95.73L43.87 96.60L41.65 97.37L39.41 97.75L37.27 97.52L35.29 96.64L33.55 95.20L32.01 93.42L30.60 91.60L29.18 90.00L27.60 88.80L25.77 88.03L23.67 87.60L21.39 87.29L19.08 86.85L16.96 86.06L15.21 84.79L13.94 83.04L13.15 80.92L12.71 78.61L12.40 76.33L11.97 74.23L11.20 72.40L10.00 70.82L8.40 69.40L6.58 67.99L4.80 66.45L3.36 64.71L2.48 62.73L2.25 60.59L2.63 58.35L3.40 56.13L4.27 54.00L4.95 51.97L5.20 50.00L4.95 48.03L4.27 46.00L3.40 43.87L2.63 41.65L2.25 39.41L2.48 37.27L3.36 35.29L4.80 33.55L6.58 32.01L8.40 30.60L10.00 29.18L11.20 27.60L11.97 25.77L12.40 23.67L12.71 21.39L13.15 19.08L13.94 16.96L15.21 15.21L16.96 13.94L19.08 13.15L21.39 12.71L23.67 12.40L25.77 11.97L27.60 11.20L29.18 10.00L30.60 8.40L32.01 6.58L33.55 4.80L35.29 3.36L37.27 2.48L39.41 2.25L41.65 2.63L43.87 3.40L46.00 4.27L48.03 4.95Z" fill="url(#nkav-vig)"></path><path d="M50.00 5.20L51.97 4.95L54.00 4.27L56.13 3.40L58.35 2.63L60.59 2.25L62.73 2.48L64.71 3.36L66.45 4.80L67.99 6.58L69.40 8.40L70.82 10.00L72.40 11.20L74.23 11.97L76.33 12.40L78.61 12.71L80.92 13.15L83.04 13.94L84.79 15.21L86.06 16.96L86.85 19.08L87.29 21.39L87.60 23.67L88.03 25.77L88.80 27.60L90.00 29.18L91.60 30.60L93.42 32.01L95.20 33.55L96.64 35.29L97.52 37.27L97.75 39.41L97.37 41.65L96.60 43.87L95.73 46.00L95.05 48.03L94.80 50.00L95.05 51.97L95.73 54.00L96.60 56.13L97.37 58.35L97.75 60.59L97.52 62.73L96.64 64.71L95.20 66.45L93.42 67.99L91.60 69.40L90.00 70.82L88.80 72.40L88.03 74.23L87.60 76.33L87.29 78.61L86.85 80.92L86.06 83.04L84.79 84.79L83.04 86.06L80.92 86.85L78.61 87.29L76.33 87.60L74.23 88.03L72.40 88.80L70.82 90.00L69.40 91.60L67.99 93.42L66.45 95.20L64.71 96.64L62.73 97.52L60.59 97.75L58.35 97.37L56.13 96.60L54.00 95.73L51.97 95.05L50.00 94.80L48.03 95.05L46.00 95.73L43.87 96.60L41.65 97.37L39.41 97.75L37.27 97.52L35.29 96.64L33.55 95.20L32.01 93.42L30.60 91.60L29.18 90.00L27.60 88.80L25.77 88.03L23.67 87.60L21.39 87.29L19.08 86.85L16.96 86.06L15.21 84.79L13.94 83.04L13.15 80.92L12.71 78.61L12.40 76.33L11.97 74.23L11.20 72.40L10.00 70.82L8.40 69.40L6.58 67.99L4.80 66.45L3.36 64.71L2.48 62.73L2.25 60.59L2.63 58.35L3.40 56.13L4.27 54.00L4.95 51.97L5.20 50.00L4.95 48.03L4.27 46.00L3.40 43.87L2.63 41.65L2.25 39.41L2.48 37.27L3.36 35.29L4.80 33.55L6.58 32.01L8.40 30.60L10.00 29.18L11.20 27.60L11.97 25.77L12.40 23.67L12.71 21.39L13.15 19.08L13.94 16.96L15.21 15.21L16.96 13.94L19.08 13.15L21.39 12.71L23.67 12.40L25.77 11.97L27.60 11.20L29.18 10.00L30.60 8.40L32.01 6.58L33.55 4.80L35.29 3.36L37.27 2.48L39.41 2.25L41.65 2.63L43.87 3.40L46.00 4.27L48.03 4.95Z" fill="none" stroke="#fff" stroke-opacity="0.2" stroke-width="0.8"></path></symbol></defs></svg>
<div style="width: 100%; max-width: 1176px; margin: 0 auto; box-sizing: border-box; padding: 0 20px; display: flex; flex-direction: column; gap: 56px">
<div style="max-width: 700px; display: flex; flex-direction: column; gap: 14px">
<p style="margin: 0; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #6E6E73">Why it's yours</p>
<h2 style="margin: 0; font-size: clamp(34px, 4.6vw, 56px); line-height: 1.02; font-weight: 700; letter-spacing: -0.045em; text-wrap: balance">Every address you have online is borrowed</h2>
<p style="margin: 6px 0 0; font-size: 18px; line-height: 1.5; color: #3A3A3C">Your handle belongs to a platform. Your email belongs to a provider. Your domain is yours until you miss a renewal.</p>
<p style="margin: 0; font-size: 18px; line-height: 1.5; color: #3A3A3C"><strong style="font-weight: 600; color: #1C1917">A keyname is a name like <span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 0.92em">alice@bitcoin</span> that you hold with your own keys, so nobody can take it back.</strong> It's your address online: one name that points to every way to reach you, whichever email, chat or payment method you choose.</p>
</div>
<div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 40px 56px">
<div style="flex: 1 1 520px; min-width: 0; overflow-x: auto">
<table class="nk-cmp" style="width: 100%; min-width: 560px; font-family: 'Onest', Inter, system-ui, sans-serif; text-align: left">
<thead>
<tr>
<th scope="col" style="width: 22%; padding: 0 16px 22px 0; vertical-align: bottom; font-weight: 400"><br></th>
<th scope="col" style="width: 26%; padding: 0 16px 22px; vertical-align: bottom; font-weight: 400"><div style="display: flex; flex-direction: column; align-items: flex-start; gap: 6px"><span aria-hidden="true" style="padding: 4px 8px; border: 1px solid #8E8E93; border-radius: 999px; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.14em; color: #6E6E73">BORROWED</span><span style="margin-top: 6px; font-size: 16px; font-weight: 600; letter-spacing: -0.012em; color: #1C1917">A username</span><span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12.500px; font-weight: 500; color: #6E6E73">@alice</span></div></th>
<th scope="col" style="width: 26%; padding: 0 16px 22px; vertical-align: bottom; font-weight: 400"><div style="display: flex; flex-direction: column; align-items: flex-start; gap: 6px"><span aria-hidden="true" style="padding: 4px 8px; border: 1px solid #8E8E93; border-radius: 999px; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.14em; color: #6E6E73">BORROWED</span><span style="margin-top: 6px; font-size: 16px; font-weight: 600; letter-spacing: -0.012em; color: #1C1917">An email address</span><span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12.500px; font-weight: 500; color: #6E6E73">alice@gmail.com</span></div></th>
<th scope="col" style="width: 26%; padding: 0 0 22px 16px; vertical-align: bottom; font-weight: 400"><div style="display: flex; flex-direction: column; align-items: flex-start; gap: 6px"><span aria-hidden="true" style="padding: 4px 8px; border: 1px solid #8E8E93; border-radius: 999px; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.14em; color: #6E6E73">RENTED</span><span style="margin-top: 6px; font-size: 16px; font-weight: 600; letter-spacing: -0.012em; color: #1C1917">A domain</span><span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12.500px; font-weight: 500; color: #6E6E73">alice.com</span></div></th>
</tr>
</thead>
<tbody>
<tr>
<th scope="row" style="padding: 22px 16px 22px 0; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; font-weight: 600; color: #1C1917">Who holds it</th>
<td style="padding: 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">A platform</td>
<td style="padding: 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">A provider</td>
<td style="padding: 22px 0 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">A registrar, while you pay</td>
</tr>
<tr>
<th scope="row" style="padding: 22px 16px 22px 0; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; font-weight: 600; color: #1C1917">Can it be taken away</th>
<td style="padding: 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">Suspended, reclaimed or renamed</td>
<td style="padding: 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">Gone if the provider closes the account</td>
<td style="padding: 22px 0 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">Gone if you miss a renewal</td>
</tr>
<tr>
<th scope="row" style="padding: 22px 16px 22px 0; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; font-weight: 600; color: #1C1917">Where it's recorded</th>
<td style="padding: 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">Somebody's server</td>
<td style="padding: 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">Somebody's server</td>
<td style="padding: 22px 0 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">A registry</td>
</tr>
<tr>
<th scope="row" style="padding: 22px 16px 22px 0; vertical-align: top; border-top: 1px solid #E5E5EA; border-bottom: 1px solid #E5E5EA; font-size: 14.500px; font-weight: 600; color: #1C1917">What it costs</th>
<td style="padding: 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; border-bottom: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">Free, on their terms</td>
<td style="padding: 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; border-bottom: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">Free, on their terms</td>
<td style="padding: 22px 0 22px 16px; vertical-align: top; border-top: 1px solid #E5E5EA; border-bottom: 1px solid #E5E5EA; font-size: 14.500px; line-height: 1.4; color: #6E6E73">Rent, every year</td>
</tr>
</tbody>
</table>
</div>
<div class="nk-art" style="flex: 1 1 340px; max-width: 440px; min-width: 0; box-sizing: border-box; padding: 32px; border-radius: 28px; background: #000000; color: #FFFFFF; display: flex; flex-direction: column; font-family: 'Onest', Inter, system-ui, sans-serif">
<div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 12px">
<svg aria-hidden="true" width="64" height="64" style="flex: 0 0 64px"><use href="#nk-av"></use></svg>
<span aria-hidden="true" style="padding: 6px 10px; border-radius: 999px; background: #FFFFFF; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; color: #000000">YOURS</span>
</div>
<h3 style="margin: 20px 0 0; font-size: 15px; font-weight: 600; color: #9A9AA4">A keyname</h3>
<p style="margin: 2px 0 0; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: clamp(26px, 3vw, 36px); line-height: 1.1; font-weight: 700; letter-spacing: -0.04em; color: #FFFFFF">alice@bitcoin</p>
<ul style="margin: 24px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column">
<li style="display: flex; flex-direction: column; gap: 5px; padding: 14px 0; border-top: 1px solid rgba(255, 255, 255, 0.16)"><span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 11px; font-weight: 500; letter-spacing: 0.12em; text-transform: uppercase; color: #8E8E93">Who holds it</span><span style="font-size: 18px; line-height: 1.3; font-weight: 600; letter-spacing: -0.012em">You, on keys only you hold</span></li>
<li style="display: flex; flex-direction: column; gap: 5px; padding: 14px 0; border-top: 1px solid rgba(255, 255, 255, 0.16)"><span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 11px; font-weight: 500; letter-spacing: 0.12em; text-transform: uppercase; color: #8E8E93">Can it be taken away</span><span style="font-size: 18px; line-height: 1.3; font-weight: 600; letter-spacing: -0.012em">No. Not by a platform, and not by us</span></li>
<li style="display: flex; flex-direction: column; gap: 5px; padding: 14px 0; border-top: 1px solid rgba(255, 255, 255, 0.16)"><span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 11px; font-weight: 500; letter-spacing: 0.12em; text-transform: uppercase; color: #8E8E93">Where it's recorded</span><span style="font-size: 18px; line-height: 1.3; font-weight: 600; letter-spacing: -0.012em">Anchored in Bitcoin</span></li>
<li style="display: flex; flex-direction: column; gap: 5px; padding: 14px 0; border-top: 1px solid rgba(255, 255, 255, 0.16)"><span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 11px; font-weight: 500; letter-spacing: 0.12em; text-transform: uppercase; color: #8E8E93">What it costs</span><span style="font-size: 18px; line-height: 1.3; font-weight: 600; letter-spacing: -0.012em">$25 once, or free if you qualify</span></li>
</ul>
<a href="#lookup" data-call="1" style="margin-top: 14px; display: flex; align-items: center; justify-content: center; gap: 10px; height: 56px; padding: 0 22px; border-radius: 999px; background: #FFFFFF; color: #1C1917; font-size: 17px; font-weight: 600; text-decoration: none">Check your name<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a>
</div>
</div>
</div>
</section>

<section id="how" style="width: 100%; box-sizing: border-box; padding: clamp(72px, 8vw, 112px) 0; background: #FFFFFF; color: #1C1917">
<div style="width: 100%; max-width: 1176px; margin: 0 auto; box-sizing: border-box; padding: 0 20px; display: flex; flex-direction: column; gap: 48px">
<div style="display: flex; flex-direction: column; gap: 14px">
<p style="margin: 0; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #6E6E73">Get started</p>
<h2 style="margin: 0; font-size: clamp(34px, 4.6vw, 56px); line-height: 1.02; font-weight: 700; letter-spacing: -0.045em; text-wrap: balance">Three steps, then it's yours.</h2>
<p style="margin: 6px 0 0; max-width: 620px; font-size: 18px; line-height: 1.5; color: #3A3A3C">A keyname is $25, paid once. During early access it can be free: prove an X, Hacker News or Stacker News account that qualifies and you pay nothing. <a href="/pricing" style="font-weight: 600; color: #1C1917">See if you qualify</a></p>
</div>
<ol style="list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 40px 24px">
<li style="min-width: 0; display: flex; flex-direction: column; gap: 10px">
<div style="box-sizing: border-box; height: 216px; margin-bottom: 14px; padding: 24px; border-radius: 28px; background: #0C0C0F; color: #FFFFFF; box-shadow: 0 30px 50px -30px rgba(0, 0, 0, 0.55); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; font-family: 'Onest', Inter, system-ui, sans-serif">
<span style="display: inline-flex; align-items: center; gap: 10px; height: 52px; padding: 0 22px; border-radius: 999px; background: #FFFFFF; color: #1C1917; font-size: 16px; font-weight: 600"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"></circle><path d="M11 12l8-8M16 7l3 3M14 9l2 2"></path></svg>Create a passkey</span>
<span style="font-size: 14px; font-weight: 500; color: #9A9AA4">No email, no password</span>
</div>
<span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #6E6E73">Step 1</span>
<h3 style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.025em">Sign up</h3>
<p style="margin: 0; font-size: 16px; line-height: 1.45; color: #3A3A3C">One tap with a passkey.</p>
</li>
<li style="min-width: 0; display: flex; flex-direction: column; gap: 10px">
<div style="box-sizing: border-box; height: 216px; margin-bottom: 14px; padding: 24px; border-radius: 28px; background: #0C0C0F; color: #FFFFFF; box-shadow: 0 30px 50px -30px rgba(0, 0, 0, 0.55); display: flex; flex-direction: column; justify-content: center; gap: 12px; font-family: 'Onest', Inter, system-ui, sans-serif">
<span style="display: flex; align-items: center; height: 56px; padding: 0 8px 0 20px; border-radius: 999px; background: #1C1C21; font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 16px; font-weight: 700; letter-spacing: -0.02em">you@bitcoin<span style="margin-left: auto; display: inline-flex; align-items: center; height: 36px; padding: 0 14px; border-radius: 999px; background: rgba(86, 211, 148, 0.14); color: #56D394; font-family: 'Onest', Inter, system-ui, sans-serif; font-size: 14px; font-weight: 600; letter-spacing: 0">Available</span></span>
<span style="display: flex; align-items: center; justify-content: center; height: 52px; border-radius: 999px; background: #FFFFFF; color: #1C1917; font-size: 16px; font-weight: 600">Pay $25 once</span>
<span style="text-align: center; font-size: 14px; font-weight: 500; color: #9A9AA4">or prove an account and pay nothing</span>
</div>
<span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #6E6E73">Step 2</span>
<h3 style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.025em">Pick your keyname</h3>
<p style="margin: 0; font-size: 16px; line-height: 1.45; color: #3A3A3C">$25 once, or free if you qualify.</p>
</li>
<li style="min-width: 0; display: flex; flex-direction: column; gap: 10px">
<div style="box-sizing: border-box; height: 216px; margin-bottom: 14px; padding: 24px; border-radius: 28px; background: #0C0C0F; color: #FFFFFF; box-shadow: 0 30px 50px -30px rgba(0, 0, 0, 0.55); display: flex; flex-direction: column; justify-content: center; font-family: 'Onest', Inter, system-ui, sans-serif">
<div style="padding: 4px 18px; border-radius: 20px; background: #1C1C21; display: flex; flex-direction: column">
<span style="display: flex; align-items: center; gap: 12px; height: 58px"><b style="font-size: 17px; font-weight: 600; letter-spacing: -0.012em">X</b><span style="margin-left: auto; font-size: 15.500px; color: #8D8D96">@you</span><svg aria-hidden="true" width="24" height="24" style="flex: 0 0 24px; color: #E66C1A; --tick: #FFFFFF"><use href="#ka-seal"></use></svg></span>
<span style="display: flex; align-items: center; gap: 12px; height: 58px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1)"><b style="font-size: 17px; font-weight: 600; letter-spacing: -0.012em">GitHub</b><span style="margin-left: auto; font-size: 15.500px; color: #8D8D96">you</span><svg aria-hidden="true" width="24" height="24" style="flex: 0 0 24px; color: #E66C1A; --tick: #FFFFFF"><use href="#ka-seal"></use></svg></span>
</div>
</div>
<span style="font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 12px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #6E6E73">Step 3</span>
<h3 style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.025em">Prove your accounts</h3>
<p style="margin: 0; font-size: 16px; line-height: 1.45; color: #3A3A3C">Each one you prove shows as verified.</p>
</li>
</ol>
</div>
</section>

</main>

<footer class="site-foot" style="margin-top: auto; width: 100%; max-width: 1088px; margin-left: auto; margin-right: auto; box-sizing: border-box; padding: 0 24px 48px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px 32px">
<div style="display: flex; flex-direction: column; gap: 8px">
<span style="display: inline-flex; color: #1C1917"><svg width="63" height="36" viewBox="0 0 245 140" fill="none" role="img" aria-label="nacho" xmlns="http://www.w3.org/2000/svg"><path d="M36.239 21.244 C31.0838 9.82436 41.3339 -2.52292 53.5024 0.448335 L179.208 31.1425 C190.465 33.8911 194.511 47.8102 186.482 56.1681 L110.391 135.379 C110.391 135.379 90.2317 140.848 85.8535 131.149 Z" fill="#1c1917"></path><path d="M5.9383 50.729C7.25191 50.729 8.56535 51.0452 10.2993 52.6219L31.8453 71.9672V51.3083H41.7776V80.4304C41.7774 85.1086 38.9388 87.0528 35.7859 87.0528C34.4198 87.0528 33.1062 86.738 31.4249 85.1613L9.87892 65.816V86.4748H0V57.3007C0 52.6222 2.83786 50.729 5.9383 50.729Z" fill="currentColor"></path><path d="M135.944 60.455H119.653C113.768 60.4552 109.354 63.9764 109.354 69.0224C109.354 74.0162 113.715 77.4334 119.653 77.4336H142.933L135.944 86.4748H119.653C107.462 86.4746 98.4756 78.7477 98.4756 68.5499C98.4756 58.2468 107.462 51.3085 119.653 51.3083H142.933L135.944 60.455Z" fill="currentColor"></path><path d="M157.64 63.7656H178.555V51.3083H189.38V86.4748H178.555V72.9123H157.64V86.4748H146.709V51.3083H157.64V63.7656Z" fill="currentColor"></path><path fill-rule="evenodd" clip-rule="evenodd" d="M219.304 87.0528C202.173 87.0527 193.608 81.4284 193.608 68.8649C193.608 56.3016 202.173 50.7291 219.304 50.729C236.435 50.7291 245 56.3016 245 68.8649C245 81.4284 236.435 87.0527 219.304 87.0528ZM204.433 68.8649C204.433 61.2956 208.374 59.8757 219.304 59.8757C230.234 59.8757 234.175 61.2956 234.175 68.8649C234.175 76.4345 230.234 77.9061 219.304 77.9061C208.374 77.9061 204.433 76.4345 204.433 68.8649Z" fill="currentColor"></path><path fill-rule="evenodd" clip-rule="evenodd" d="M48.7224 77.8447L65.1481 54.6723C66.589 52.6647 68.6812 50.7314 71.9792 50.7314C75.2771 50.7314 77.3693 52.6647 78.8102 54.6723L95.2359 77.8447C97.8025 81.4653 95.2145 86.4748 90.7775 86.4748H53.1809C48.7438 86.4748 46.1558 81.4653 48.7224 77.8447ZM61.8707 77.4336L71.9792 63.1355L82.0876 77.4336H61.8707Z" fill="currentColor"></path><g filter="url(#nachoLogoShadow)"><path d="M135.577 60.7236H119.286C113.401 60.7238 108.987 64.245 108.987 69.291C108.987 74.2847 113.348 77.702 119.286 77.7021H142.565L135.577 86.7432H119.286C107.094 86.743 98.1079 79.0163 98.1079 68.8184C98.1079 58.5153 107.094 51.5773 119.286 51.5771H142.565L135.577 60.7236ZM157.272 64.0342H178.187V51.5771H189.012V52.1758C188.329 53.6892 187.369 55.1307 186.115 56.4365L170.03 73.1807H157.272V86.4609L157.001 86.7432H146.341V51.5771H157.272V64.0342ZM71.6118 51C74.9095 51.0001 77.002 52.9329 78.4429 54.9404L94.8687 78.1133C97.435 81.7339 94.8466 86.7432 90.4097 86.7432H65.3188L56.3374 66.8506L64.7808 54.9404C66.2216 52.933 68.3141 51 71.6118 51ZM61.5034 77.7021H81.7202L71.6118 63.4043L61.5034 77.7021Z" fill="white"></path></g><defs><filter id="nachoLogoShadow" x="52.3374" y="51" width="140.675" height="43.7432" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="4" stdDeviation="2" flood-color="#000000" flood-opacity="0.25"></feDropShadow></filter></defs></svg></span>
<p style="margin: 0; font-size: 13px; color: #6E6E73">Keynames on the Spaces protocol · © 2026 Impervious Inc</p>
</div>
<nav aria-label="Footer" style="display: flex; flex-wrap: wrap; gap: 0 4px; font-size: 14px; font-weight: 500">
<a href="/pricing" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px; text-decoration: none; color: #3A3A3C">Pricing</a>
<a href="/registry" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px; text-decoration: none; color: #3A3A3C">Registry</a>
<a href="https://nacho.io/privacy" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px; text-decoration: none; color: #3A3A3C">Privacy</a>
<a href="https://nacho.io/terms" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px; text-decoration: none; color: #3A3A3C">Terms</a>
<a href="mailto:support@impervious.com" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px; text-decoration: none; color: #3A3A3C">Support</a>
<a href="https://spacesprotocol.org" style="display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px; text-decoration: none; color: #3A3A3C">Spaces protocol</a>
</nav>
</footer>

</div>
`;
