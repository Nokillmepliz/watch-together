// A data-only release can update its public version without rewriting the app entry point.
(() => {
  const footer = document.getElementById('footer-version');
  const release = document.documentElement.dataset.releaseVersion;
  if (!footer || !/^\d+\.\d+\.\d+$/.test(release || '')) return;
  const sync = () => {
    const current = footer.textContent;
    const next = current.replace(/\b\d+\.\d+\.\d+\b/, release);
    if (next !== current) footer.textContent = next;
  };
  sync();
  new MutationObserver(sync).observe(footer, { childList: true, characterData: true, subtree: true });
})();

// Public release timing only; historic entries were verified against GitHub release commits.
// For future releases add UTC timestamp at packaging; replace it with exact commit time once known.
const releaseTimes = Object.freeze({
  "0.5.139": {
    "timestamp": "2026-12-29T02:51:25Z",
    "kind": "build"
  },
  "0.5.138": {
    "timestamp": "2026-12-29T02:32:58Z",
    "kind": "build"
  },
  "0.5.137": {
    "timestamp": "2026-12-29T02:11:58Z",
    "kind": "build"
  },
  "0.5.136": {
    "timestamp": "2026-12-29T01:52:33Z",
    "kind": "build"
  },
  "0.5.135": {
    "timestamp": "2026-12-29T01:37:36Z",
    "kind": "build"
  },
  "0.5.134": {
    "timestamp": "2026-12-29T01:14:23Z",
    "kind": "build"
  },
  "0.5.133": {
    "timestamp": "2026-12-29T01:05:04Z",
    "kind": "build"
  },
  "0.5.132": {
    "timestamp": "2026-12-29T00:53:30Z",
    "kind": "build"
  },
  "0.5.131": {
    "timestamp": "2026-12-28T23:13:09Z",
    "kind": "build"
  },
  "0.5.130": {
    "timestamp": "2026-12-28T22:52:09Z",
    "kind": "build"
  },
  "0.5.129": {
    "timestamp": "2026-12-28T22:33:09Z",
    "kind": "build"
  },
  "0.5.128": {
    "timestamp": "2026-12-28T22:12:41Z",
    "kind": "build"
  },
  "0.5.127": {
    "timestamp": "2026-12-28T21:52:23Z",
    "kind": "build"
  },
  "0.5.126": {
    "timestamp": "2026-12-28T21:32:22Z",
    "kind": "build"
  },
  "0.5.125": {
    "timestamp": "2026-12-28T21:12:47Z",
    "kind": "build"
  },
  "0.5.124": {
    "timestamp": "2026-12-28T20:52:10Z",
    "kind": "build"
  },
  "0.5.123": {
    "timestamp": "2026-12-28T20:33:26Z",
    "kind": "build"
  },
  "0.5.122": {
    "timestamp": "2026-12-28T19:37:15Z",
    "kind": "build"
  },
  "0.5.121": {
    "timestamp": "2026-12-28T19:23:50Z",
    "kind": "build"
  },
  "0.5.120": {
    "timestamp": "2026-12-28T18:04:14Z",
    "kind": "build"
  },
  "0.5.119": {
    "timestamp": "2026-12-28T17:53:46Z",
    "kind": "build"
  },
  "0.5.118": {
    "timestamp": "2026-12-28T17:34:50Z",
    "kind": "build"
  },
  "0.5.117": {
    "timestamp": "2026-12-28T17:07:50Z",
    "kind": "build"
  },
  "0.5.116": {
    "timestamp": "2026-12-28T15:35:10Z",
    "sha": "231313c06108afd02743ff14df95063a8f0101ed"
  },
  "0.5.115": {
    "timestamp": "2026-12-28T15:30:49Z",
    "sha": "92f7ebe8bb4e28a3a1c901a8af833361c3b36a5f"
  },
  "0.5.114": {
    "timestamp": "2026-12-28T15:28:57Z",
    "sha": "c13350f61fa168bf2122de0fd49befe53e5f24cd"
  },
  "0.5.113": {
    "timestamp": "2026-12-28T15:27:36Z",
    "sha": "cc030ab9b48a4c4fd758d43207851c79c5cb3498"
  },
  "0.5.112": {
    "timestamp": "2026-12-28T15:26:25Z",
    "sha": "82ee69770984bdeee33a3bcb2f79b23602a19b3d"
  },
  "0.5.111": {
    "timestamp": "2026-12-28T15:24:21Z",
    "sha": "0dfaddb68f7b8aea632795ce6e0963e3e8320bc9"
  },
  "0.5.110": {
    "timestamp": "2026-12-28T14:10:27Z",
    "sha": "f4a2fc14b62e0c53649ffd68b888c46f29e1eb8b"
  },
  "0.5.109": {
    "timestamp": "2026-12-28T14:08:43Z",
    "sha": "e6701513e15144c7f2fcc9edf66ab56de49b3bff"
  },
  "0.5.108": {
    "timestamp": "2026-12-28T14:03:52Z",
    "sha": "15b57d9418928718fb98d9095a0dc753fa7efccd"
  },
  "0.5.107": {
    "timestamp": "2026-12-28T12:00:01Z",
    "sha": "56b131fe840c822739eec8ee9a8f957abca721b3"
  },
  "0.5.106": {
    "timestamp": "2026-12-28T11:54:46Z",
    "sha": "2a427da6551ecfaef2a747cff2ae5e47b662f773"
  },
  "0.5.105": {
    "timestamp": "2026-12-28T11:42:20Z",
    "sha": "af91a6705b43e2f3575b63a2f989a5a4ab5b61f0"
  },
  "0.5.104": {
    "timestamp": "2026-12-28T06:48:49Z",
    "sha": "c893db60a25f936618b69dccc122f09d4ace1b0d"
  },
  "0.5.103": {
    "timestamp": "2026-12-27T20:17:01Z",
    "sha": "3a9a8497c021b088bc8cc9069c78b5c75292dbdc"
  },
  "0.5.102": {
    "timestamp": "2026-12-27T19:15:51Z",
    "sha": "c68f219713d0e1154ce2dd5811057e14b587c863"
  },
  "0.5.101": {
    "timestamp": "2026-12-27T18:22:03Z",
    "sha": "0cfce29342068beb0faecfc1f2bfcf15f64332b3"
  },
  "0.5.100": {
    "timestamp": "2026-12-27T17:20:34Z",
    "sha": "39764254c32bf517dd5947527aae779cdb34f7a6"
  },
  "0.5.99": {
    "timestamp": "2026-12-27T16:22:55Z",
    "sha": "0d9003fd1f7629889bce8bc1ad8fd9acd13901d3"
  },
  "0.5.98": {
    "timestamp": "2026-12-27T15:24:37Z",
    "sha": "2e36713eed72a3e7fd2c1ef7f53ebc994b7779ff"
  },
  "0.5.97": {
    "timestamp": "2026-12-27T14:59:09Z",
    "sha": "4357195808e18abd1c8464a7e2cbc160e9d4b736"
  },
  "0.5.96": {
    "timestamp": "2026-12-26T23:53:33Z",
    "sha": "6b4680b916f260100c689ed200d1b2aae32e575e"
  },
  "0.5.95": {
    "timestamp": "2026-12-26T22:45:48Z",
    "sha": "c9e95b855f630937c641eac0e6e3c30927eb9e22"
  },
  "0.5.94": {
    "timestamp": "2026-12-26T21:42:19Z",
    "sha": "44143a37ad8b98c070c7f88ab9ae04696cc88c2c"
  },
  "0.5.93": {
    "timestamp": "2026-12-26T21:35:03Z",
    "sha": "19c732e31c58cd6f02011aabf2c343f83497aef5"
  },
  "0.5.92": {
    "timestamp": "2026-12-26T21:14:16Z",
    "sha": "c0d7c6ab00a0900b38921c3e99eed809032941ef"
  },
  "0.5.91": {
    "timestamp": "2026-12-26T20:38:49Z",
    "sha": "22782cb3c869cbbe7cb325397921f94da940ca20"
  },
  "0.5.90": {
    "timestamp": "2026-12-26T20:33:19Z",
    "sha": "44b4bb85507a8b55f938a71bc83a3a58695d0334"
  },
  "0.5.89": {
    "timestamp": "2026-12-26T20:14:35Z",
    "sha": "3de90f5a9e34f2b7b87386d72df54440624b7688"
  },
  "0.5.88": {
    "timestamp": "2026-12-26T19:48:44Z",
    "sha": "1702cad8bea79a79ec4e85abbd7234bc52fc95bd"
  },
  "0.5.87": {
    "timestamp": "2026-12-26T19:18:28Z",
    "sha": "9d006f1d5b68053561173f6fbc3cab4d8bc6dd9f"
  },
  "0.5.86": {
    "timestamp": "2026-12-26T18:59:02Z",
    "sha": "696165167d7a4628027aad9226b19ba62041f260"
  },
  "0.5.85": {
    "timestamp": "2026-12-26T18:37:13Z",
    "sha": "8473aff1eab9ebf4777fb416fb715b0eb27dc410"
  },
  "0.5.84": {
    "timestamp": "2026-12-26T18:11:31Z",
    "sha": "483d8807e31088d80039cf2c62200b31d0d16b08"
  },
  "0.5.83": {
    "timestamp": "2026-12-26T17:54:04Z",
    "sha": "709e31da7ace1018bfbed00aa8dccf4249fef55f"
  },
  "0.5.82": {
    "timestamp": "2026-12-26T17:35:52Z",
    "sha": "68b0bfc9ac70f412730dc6d1574abf9c5c8aac9d"
  },
  "0.5.81": {
    "timestamp": "2026-12-26T17:18:09Z",
    "sha": "e19b93e9aff356023e97222bb14c307aacffed0a"
  },
  "0.5.80": {
    "timestamp": "2026-12-26T17:00:29Z",
    "sha": "2fe7520378b65a754a7437c4de6a7e210d2fa58c"
  },
  "0.5.79": {
    "timestamp": "2026-12-26T16:29:40Z",
    "sha": "ea5ff763281743a6f3462a980dd9edd19adf3d6e"
  },
  "0.5.78": {
    "timestamp": "2026-12-26T15:59:28Z",
    "sha": "16b53616efd0e04015081f90cfc8c19bb4028087"
  },
  "0.5.77": {
    "timestamp": "2026-12-26T15:30:44Z",
    "sha": "3103f3ee35a6db3e204b3eb0cf35c9f07ac2a674"
  },
  "0.5.76": {
    "timestamp": "2026-12-26T14:52:18Z",
    "sha": "0424ea9a911af16a7e211d98b592405fcf04af83"
  },
  "0.5.75": {
    "timestamp": "2026-12-26T14:01:47Z",
    "sha": "108af47aff906c5bc8f23c0018124125127c2889"
  },
  "0.5.74": {
    "timestamp": "2026-12-26T13:28:19Z",
    "sha": "fcfdcdd5d6e121f5b3958c3ea84748e14f8dc66a"
  },
  "0.5.73": {
    "timestamp": "2026-12-26T12:54:23Z",
    "sha": "ef0a93beb2a8fae21c03794d68e9ade44461cf8e"
  },
  "0.5.72": {
    "timestamp": "2026-12-26T11:46:02Z",
    "sha": "7bb913c6f545c97a79fa60fd3d31f91ac9993b6b"
  },
  "0.5.71": {
    "timestamp": "2026-12-26T11:24:58Z",
    "sha": "948f14ed279e23c11f71f1f8861d8f2cd4914edb"
  },
  "0.5.70": {
    "timestamp": "2026-12-26T11:02:29Z",
    "sha": "6d1e749144b2bec8af641860b60bd69ed24ae561"
  },
  "0.5.69": {
    "timestamp": "2026-12-26T10:28:51Z",
    "sha": "65f5d8d8c37a4765d46d379f0d2e884492af0dbb"
  },
  "0.5.68": {
    "timestamp": "2026-12-26T10:11:42Z",
    "sha": "6d6f0aaaff7d2d2a26da5ee0ef44eeee39d1566a"
  },
  "0.5.67": {
    "timestamp": "2026-12-26T09:58:03Z",
    "sha": "b1408163173678cabc1f90902be380828cb29e35"
  },
  "0.5.66": {
    "timestamp": "2026-12-26T09:32:17Z",
    "sha": "651dcfaaa3bbb8657b8b0d4ee04920a5c7710614"
  },
  "0.5.65": {
    "timestamp": "2026-12-26T08:44:31Z",
    "sha": "9f12c485f073942fdbbab8ee76aba3a08a1c4a3e"
  },
  "0.5.64": {
    "timestamp": "2026-12-26T08:27:47Z",
    "sha": "6b57c60da4f7769f88ad1de90a18ef29fe1a8215"
  },
  "0.5.63": {
    "timestamp": "2026-12-26T07:59:35Z",
    "sha": "ed0a206957174c8a5967545bbf72bb24240d856e"
  },
  "0.5.62": {
    "timestamp": "2026-12-26T07:34:02Z",
    "sha": "52b16d77f36774eec88e264dc7be388bcefaa522"
  },
  "0.5.61": {
    "timestamp": "2026-12-26T07:16:36Z",
    "sha": "c842fbd67633f8ad8fad48691683c3b00a8d8edf"
  },
  "0.5.60": {
    "timestamp": "2026-12-26T06:55:34Z",
    "sha": "221db3fef6938f0685de33671b931a53c83e798d"
  },
  "0.5.59": {
    "timestamp": "2026-12-26T06:29:36Z",
    "sha": "f06e155bc2d6c8b4141524410a0950394d3492c0"
  },
  "0.5.58": {
    "timestamp": "2026-12-26T06:04:40Z",
    "sha": "2705208fa747a0909f42e9e63c619a66a7b87b51"
  },
  "0.5.57": {
    "timestamp": "2026-12-26T05:30:11Z",
    "sha": "075cf44146e0fa37c93d25566deeea340967909f"
  },
  "0.5.56": {
    "timestamp": "2026-12-26T04:49:59Z",
    "sha": "2b93bfbbcf90238206e1ced60b305508bc434fb2"
  },
  "0.5.55": {
    "timestamp": "2026-12-26T04:33:05Z",
    "sha": "2c608ac3fd905ba12a58608904bf03a33833c8d3"
  },
  "0.5.54": {
    "timestamp": "2026-12-26T04:23:32Z",
    "sha": "da5cf828ade8ac5751409cfe5db012b551da80dc"
  },
  "0.5.53": {
    "timestamp": "2026-12-26T03:55:12Z",
    "sha": "ff07b08e2f90f90a0bed371d302f4644ef2de163"
  },
  "0.5.52": {
    "timestamp": "2026-12-26T03:40:50Z",
    "sha": "3e616ffd2d790b5b0b8343ad0310c805bcd6e5f8"
  },
  "0.5.51": {
    "timestamp": "2026-12-26T03:26:42Z",
    "sha": "27f05b87429a032a6bde63e730449094ab9fbd52"
  },
  "0.5.50": {
    "timestamp": "2026-12-26T03:08:13Z",
    "sha": "a5f09618fb6c23d96b5589aec7e182f78969f18a"
  },
  "0.5.49": {
    "timestamp": "2026-12-26T02:44:28Z",
    "sha": "7ada15f920071485ad1e07933f09320443c85d6b"
  },
  "0.5.48": {
    "timestamp": "2026-12-26T02:26:21Z",
    "sha": "2f965c2853348d3afacd8ea03e3d2bcb2b549023"
  },
  "0.5.47": {
    "timestamp": "2026-12-26T02:21:17Z",
    "sha": "b2853ac421df6d1adf1216501911c37a90f3d0f7"
  },
  "0.5.46": {
    "timestamp": "2026-12-26T01:52:01Z",
    "sha": "fa8f8e01450c7ec824795f46d3470468acacbd79"
  },
  "0.5.45": {
    "timestamp": "2026-12-26T01:49:46Z",
    "sha": "15ee5a492298c0aab8d8967deadb84a9db6004fb"
  },
  "0.5.44": {
    "timestamp": "2026-12-26T01:39:23Z",
    "sha": "a148715b7f5bca92a2f723292c22b08234f3f2c0"
  },
  "0.5.43": {
    "timestamp": "2026-12-26T01:36:50Z",
    "sha": "4e6088da30413c5dbc154e3f989f5fde93070c4c"
  },
  "0.5.42": {
    "timestamp": "2026-12-26T01:27:40Z",
    "sha": "a759494ebf41a139622cc9b9206b6a5e6aa564c2"
  },
  "0.5.41": {
    "timestamp": "2026-12-26T01:22:57Z",
    "sha": "2aacb40c2a179741d3c4127f6c1e8d0a90fed3ce"
  },
  "0.5.40": {
    "timestamp": "2026-12-26T01:07:49Z",
    "sha": "89f6eb837ab70058690788380eb02efdc39a6662"
  },
  "0.5.39": {
    "timestamp": "2026-12-25T21:44:55Z",
    "sha": "113b9dace71494caa632e5cce5d9805ea0a2461c"
  },
  "0.5.38": {
    "timestamp": "2026-12-25T16:20:43Z",
    "sha": "e110a7e285ad5ee448e28f96aa4f3625053d7dcb"
  },
  "0.5.37": {
    "timestamp": "2026-12-25T16:01:51Z",
    "sha": "c29254b3e139f384caf580ecd58de384eb16805c"
  },
  "0.5.36": {
    "timestamp": "2026-12-25T15:57:13Z",
    "sha": "78d9d47f45ecf8da4cdd852d2e28f6aa5b899616"
  },
  "0.5.35": {
    "timestamp": "2026-12-25T15:48:47Z",
    "sha": "63179523743cc47a3efeb067be67e26a086555ba"
  },
  "0.5.34": {
    "timestamp": "2026-12-25T15:45:10Z",
    "sha": "42c04669fb713e30fb08ec664aa4da7b0328fc92"
  },
  "0.5.33": {
    "timestamp": "2026-12-25T15:38:57Z",
    "sha": "4a63ecf83b68c7fee2935d95d1bcea8f50e8d124"
  },
  "0.5.32": {
    "timestamp": "2026-12-25T15:21:50Z",
    "sha": "e24e889354e0cdd469c3d3b53cdd5c267dd3359b"
  },
  "0.5.31": {
    "timestamp": "2026-12-25T15:10:10Z",
    "sha": "6616c120feb54ec4c7012877af3c29483aa81caa"
  },
  "0.5.30": {
    "timestamp": "2026-12-25T14:45:32Z",
    "sha": "390ebf3f42079a0f921ba93958c115017716751e"
  },
  "0.5.29": {
    "timestamp": "2026-12-25T14:41:59Z",
    "sha": "2d3b05f7edb281eedaeaa216bc8844cfb4690058"
  },
  "0.5.28": {
    "timestamp": "2026-12-25T14:25:20Z",
    "sha": "b10aa87e563bfe0886c88923627efb78a8e2f00a"
  },
  "0.5.27": {
    "timestamp": "2026-12-25T14:23:33Z",
    "sha": "48100675cf39400d2a08379ee0f60eb08ef9d7f8"
  },
  "0.5.26": {
    "timestamp": "2026-12-25T14:06:59Z",
    "sha": "b9f81d695a32ebb3b141fdd8a8f695387902635e"
  },
  "0.5.25": {
    "timestamp": "2026-12-24T12:51:04Z",
    "sha": "102530a092b32ff3fc608bfc1ba78e3d44c6076b"
  },
  "0.5.24": {
    "timestamp": "2026-12-24T11:56:43Z",
    "sha": "6d0b12419b7b502f5b350a1ecafff2d94931577b"
  },
  "0.5.23": {
    "timestamp": "2026-12-24T00:02:52Z",
    "sha": "d6ccbbbf83dee9c251313444e6afec888eea0001"
  },
  "0.5.22": {
    "timestamp": "2026-12-23T23:24:34Z",
    "sha": "f4487df7544ea843a1f7e9fa1a168bc10200c6c7"
  },
  "0.5.19": {
    "timestamp": "2026-12-23T22:55:15Z",
    "sha": "b372d3154d62b1e8ccb92dba826d569542444853"
  },
  "0.5.17": {
    "timestamp": "2026-12-23T22:24:05Z",
    "sha": "6bf6811f65005e19cb9cec57ca775c1cc0fc225f"
  },
  "0.5.15": {
    "timestamp": "2026-12-23T20:57:31Z",
    "sha": "275c5d23529131d7ea9a25a4e27cbb0e2f201b41"
  },
  "0.5.14": {
    "timestamp": "2026-12-23T20:32:17Z",
    "sha": "cd0ceb04e981c252890a6fb321c097c409f566a8"
  },
  "0.5.13": {
    "timestamp": "2026-12-23T16:37:55Z",
    "sha": "cd48e0c95944bc659b9a5208806b02895634d84f"
  },
  "0.5.6": {
    "timestamp": "2026-12-23T15:03:52+03:00",
    "sha": "f5257e58e243a3d000dc98df74964e1b3b53e715"
  },
  "0.5.5": {
    "timestamp": "2026-12-23T14:56:51+03:00",
    "sha": "d4218844a054534c3857a1b3a76bb2f76a854a39"
  },
  "0.5.4": {
    "timestamp": "2026-12-23T14:37:58+03:00",
    "sha": "98f0ba72328a27cf0391d536e9e0d233074ac720"
  },
  "0.5.2": {
    "timestamp": "2026-12-23T14:18:38+03:00",
    "sha": "3cc23f9b3c70f2f3b3ae4f8e0a1f5bbccafe1d01"
  },
  "0.5.1": {
    "timestamp": "2026-12-23T14:15:23+03:00",
    "sha": "b9c505414b428caad34cdbb50c3e4547b1513837"
  },
  "0.5.0": {
    "timestamp": "2026-12-23T07:06:28+03:00",
    "sha": "9309c6b763d0e51312e4a6ddbd3ae73a2048a9c6"
  },
  "0.4.6": {
    "timestamp": "2026-12-23T06:32:51+03:00",
    "sha": "360ab557d4896b45d75aeee517908117e6e546ac"
  },
  "0.4.5": {
    "timestamp": "2026-12-23T06:24:26+03:00",
    "sha": "8d9f9f52c9323983f09bddd7bf40a8b2ae66b3f5"
  },
  "0.4.2": {
    "timestamp": "2026-12-23T05:45:01+03:00",
    "sha": "536a66d93116c73ed91bedf575216e21d05516a0"
  },
  "0.4.0": {
    "timestamp": "2026-12-23T04:15:21+03:00",
    "sha": "48e3839ebe05077f88e1d8e8a3c126252e455b31"
  },
  "0.3.0": {
    "timestamp": "2026-12-23T02:45:28+03:00",
    "sha": "bd64207bb9caf0d26f0658477b3a773c54afb60b"
  },
  "0.2.0": {
    "timestamp": "2026-12-23T01:08:23+03:00",
    "sha": "b0c6c5ca192a661ad9cb579e6c2eb91ffaf689d5"
  },
  "0.1.0": {
    "timestamp": "2026-12-22T17:12:48+03:00",
    "sha": "3f538208ed5f0b4944eb970b3e1ce56be41fef75"
  }
});

(() => {
  const body = document.getElementById('release-log-body');
  if (!body) return;
  const format = new Intl.DateTimeFormat('ru-RU', {timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function decorate() {
    for (const row of body.querySelectorAll('.release-entry')) {
      const version = row.querySelector('.release-version')?.textContent?.trim().replace(/^v/,'');
      const dateBox = row.querySelector('.release-entry-date');
      if (!dateBox || !version || !Object.hasOwn(releaseTimes,version)) continue;
      const entry = releaseTimes[version];
      const instant = new Date(entry.timestamp);
      if (!Number.isFinite(instant.getTime()) || dateBox.querySelector('.release-entry-time')) continue;
      const time = document.createElement('time');
      time.className = 'release-entry-time';
      time.dateTime = instant.toISOString();
      time.textContent = format.format(instant) + ' МСК';
      time.title = entry.kind === 'build' ? 'Время подготовки релиза по Москве' : 'Время коммита релиза в GitHub по Москве';
      dateBox.append(time);
    }
  }
  // The dialog is rendered and cleared only by its existing authenticated owner/member flow.
  // No access, attribution, private state or storage logic is changed here.
  new MutationObserver(decorate).observe(body,{childList:true,subtree:true});
  decorate();
})();
