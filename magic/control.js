(() => {
  let deviceKey = "";
  try { localStorage.removeItem("magic_pin"); } catch {}

  window.setMagicDeviceKey = value => {
    if (/^device_[0-9a-f]{64}$/.test(value)) deviceKey = value;
  };

  window.sendMagicCommand = async (name, args) => {
    if (!deviceKey) return "app_required";
    const response = await fetch(CONFIG.url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { apikey: CONFIG.key, "Content-Type": "application/json" },
      body: JSON.stringify({ ...args, p_pin: deviceKey })
    });
    return response.ok ? response.json() : "error";
  };

  window.magicCommandError = value => ({
    app_required: "에일린 마술 앱에서 이 화면을 열어 주세요",
    wrong: "앱 조작 권한을 확인할 수 없습니다",
    invalid: "선택한 값을 확인해 주세요"
  })[value] || "전송 실패";
})();
