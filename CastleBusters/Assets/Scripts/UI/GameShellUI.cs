using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.UI;
using UnityEngine.UI;

namespace CastleBusters
{
    /// <summary>
    /// Castle Busters HUD: Top VS bar with Castle % & Round counter, Bottom Unit Cards,
    /// floating damage/score numbers, Pause/Settings, and End screen.
    /// </summary>
    public class GameShellUI : MonoBehaviour
    {
        private Canvas _canvas;
        private GameObject _titlePanel;
        private TextMeshProUGUI _titlePrompt;
        private GameObject _hudPanel;
        private TextMeshProUGUI _playerPctText;
        private TextMeshProUGUI _roundText;
        private TextMeshProUGUI _enemyPctText;
        private Image _playerBarFill;
        private Image _enemyBarFill;
        private TextMeshProUGUI _aimText;
        private Image[] _cardBorders = new Image[3];
        private TextMeshProUGUI[] _cardLabels = new TextMeshProUGUI[3];
        private GameObject _pausePanel;
        private GameObject _endPanel;
        private TextMeshProUGUI _endTitleText;
        private TextMeshProUGUI _endStatsText;
        private Image _flashOverlay;
        private Image _fadeOverlay;

        private Sprite _whiteSprite;
        private bool _startingBattle;

        private void Awake()
        {
            BuildWhiteSprite();
            EnsureEventSystem();
            BuildCanvas();
        }

        private void Start()
        {
            var mgr = CastleBattleManager.Instance;
            if (mgr != null)
            {
                mgr.StateChanged += OnStateChanged;
                mgr.StatsChanged += RefreshStats;
                mgr.FloatingTextRequested += OnFloatingText;
                OnStateChanged(mgr.State);
                RefreshStats();
            }
            StartCoroutine(FadeFromBlack());
        }

        private void OnDestroy()
        {
            var mgr = CastleBattleManager.Instance;
            if (mgr != null)
            {
                mgr.StateChanged -= OnStateChanged;
                mgr.StatsChanged -= RefreshStats;
                mgr.FloatingTextRequested -= OnFloatingText;
            }
        }

        private void Update()
        {
            var mgr = CastleBattleManager.Instance;
            if (mgr == null) return;

            var kb = Keyboard.current;
            var mouse = Mouse.current;

            if (mgr.State == BattleState.Ready)
            {
                if (_titlePrompt != null)
                {
                    float a = Mathf.Lerp(0.45f, 1.0f, 0.5f + 0.5f * Mathf.Sin(Time.unscaledTime * 3.8f));
                    var c = Palette.UiText;
                    c.a = a;
                    _titlePrompt.color = c;
                }

                bool anyPress = (kb != null && kb.anyKey.wasPressedThisFrame) ||
                                (mouse != null && mouse.leftButton.wasPressedThisFrame);
                if (anyPress && !_startingBattle)
                {
                    _startingBattle = true;
                    SynthAudio.Instance?.PlayUiClick();
                    StartCoroutine(TransitionToBattle());
                }
            }
            else if (mgr.State == BattleState.PlayerTurn || mgr.State == BattleState.EnemyTurn ||
                     mgr.State == BattleState.ProjectileInFlight || mgr.State == BattleState.Paused)
            {
                if (kb != null && kb.escapeKey.wasPressedThisFrame)
                {
                    SynthAudio.Instance?.PlayUiClick();
                    mgr.TogglePause();
                }

                if (_aimText != null && mgr.State == BattleState.PlayerTurn)
                {
                    int ang = Mathf.RoundToInt(mgr.AimPitch);
                    int pwr = Mathf.RoundToInt(Mathf.InverseLerp(12f, 34f, mgr.AimSpeed) * 100f);
                    _aimText.text = $"AIM WITH MOUSE (OR W/S {ang}° • A/D {pwr}%)   |   1/2/3: UNIT   |   CLICK / SPACE: FIRE";
                }
            }
        }

        private IEnumerator TransitionToBattle()
        {
            yield return Ease.Tween(0.15f, t =>
            {
                var c = Palette.UiPanel;
                c.a = t * 0.7f;
                _fadeOverlay.color = c;
            }, Ease.OutCubic, true);

            CastleBattleManager.Instance?.StartBattle();

            yield return Ease.Tween(0.15f, t =>
            {
                var c = Palette.UiPanel;
                c.a = (1f - t) * 0.7f;
                _fadeOverlay.color = c;
            }, Ease.OutCubic, true);
        }

        private IEnumerator FadeFromBlack()
        {
            yield return Ease.Tween(0.3f, t =>
            {
                var c = Palette.UiPanel;
                c.a = 1f - t;
                _fadeOverlay.color = c;
            }, Ease.OutCubic, true);
        }

        private void OnStateChanged(BattleState state)
        {
            _titlePanel.SetActive(state == BattleState.Ready);
            bool inBattle = state == BattleState.PlayerTurn || state == BattleState.ProjectileInFlight ||
                            state == BattleState.EnemyTurn || state == BattleState.Paused;
            _hudPanel.SetActive(inBattle);
            _pausePanel.SetActive(state == BattleState.Paused);
            _endPanel.SetActive(state == BattleState.Won || state == BattleState.Lost);

            if (state == BattleState.Won || state == BattleState.Lost)
            {
                bool won = state == BattleState.Won;
                _endTitleText.text = won ? "VICTORY!" : "DEFEAT!";
                _endTitleText.color = won ? Palette.Accent : Palette.Danger;
                var mgr = CastleBattleManager.Instance;
                _endStatsText.text = $"SCORE: {mgr.Score}\nROUNDS: {mgr.RoundNumber}";
                StartCoroutine(PlayMilestoneMoment(won));
            }
            RefreshStats();
        }

        private IEnumerator PlayMilestoneMoment(bool won)
        {
            SynthAudio.Instance?.PlayMilestoneSting();
            Color flashCol = won ? Palette.Accent : Palette.Danger;
            yield return Ease.Tween(0.18f, t =>
            {
                flashCol.a = (1f - t) * 0.45f;
                _flashOverlay.color = flashCol;
            }, Ease.OutCubic, true);

            var rt = _endPanel.GetComponent<RectTransform>();
            yield return Ease.Tween(0.35f, t =>
            {
                rt.localScale = Vector3.one * Mathf.Max(0.01f, t);
            }, Ease.OutBack, true);
        }

        private void RefreshStats()
        {
            var mgr = CastleBattleManager.Instance;
            if (mgr == null) return;

            int pPct = mgr.GetCastlePercent(TeamSide.Player);
            int ePct = mgr.GetCastlePercent(TeamSide.Enemy);
            _playerPctText.text = $"{pPct}%";
            _enemyPctText.text = $"{ePct}%";
            _playerBarFill.fillAmount = pPct / 100f;
            _enemyBarFill.fillAmount = ePct / 100f;

            string turnLabel = mgr.State == BattleState.EnemyTurn ? "RIVAL TURN" :
                               (mgr.State == BattleState.ProjectileInFlight ? "INCOMING!" : "YOUR TURN");
            _roundText.text = $"VS  •  ROUND {mgr.RoundNumber}\n{turnLabel}";
            _roundText.color = mgr.State == BattleState.EnemyTurn ? Palette.EnemyTeam : Palette.Accent;

            for (int i = 0; i < mgr.PlayerUnits.Count && i < 3; i++)
            {
                var u = mgr.PlayerUnits[i];
                bool alive = u != null && u.IsAlive;
                if (_cardBorders[i] != null && _cardLabels[i] != null)
                {
                    bool sel = i == mgr.SelectedUnitIndex && alive;
                    _cardBorders[i].color = sel ? Palette.Accent : (alive ? Palette.Shadow : Palette.UiPanel);
                    string hpStr = alive ? $"{Mathf.CeilToInt(u.CurrentHp)} HP" : "KO";
                    _cardLabels[i].text = $"[{i + 1}] {u.Kind.ToString().ToUpper()}\n{hpStr}";
                }
            }
        }

        private void OnFloatingText(Vector3 worldPos, int value, bool isDamage)
        {
            StartCoroutine(SpawnFloatingPopup(worldPos, isDamage ? $"-{value}" : $"+{value}", isDamage));
        }

        private IEnumerator SpawnFloatingPopup(Vector3 worldPos, string label, bool isDamage)
        {
            var cam = Camera.main;
            if (cam == null) yield break;

            var go = new GameObject("FloatingPopup", typeof(RectTransform), typeof(TextMeshProUGUI));
            go.transform.SetParent(_canvas.transform, false);
            var tmp = go.GetComponent<TextMeshProUGUI>();
            tmp.text = label;
            tmp.fontSize = isDamage ? 26f : 22f;
            tmp.fontStyle = FontStyles.Bold;
            tmp.alignment = TextAlignmentOptions.Center;
            tmp.color = isDamage ? Palette.Danger : Palette.Accent;

            var rt = go.GetComponent<RectTransform>();
            rt.sizeDelta = new Vector2(180f, 44f);

            Vector3 startWorld = worldPos + Vector3.up * 0.6f;
            yield return Ease.Tween(0.6f, t =>
            {
                if (go == null) return;
                Vector3 wp = startWorld + Vector3.up * (t * 1.4f);
                Vector3 sp = cam.WorldToScreenPoint(wp);
                if (sp.z > 0f)
                {
                    RectTransformUtility.ScreenPointToLocalPointInRectangle(
                        _canvas.GetComponent<RectTransform>(), sp, cam, out var localPt);
                    rt.anchoredPosition = localPt;
                }
                var c = tmp.color;
                c.a = 1f - t;
                tmp.color = c;
            }, Ease.OutCubic, true);

            if (go != null) Destroy(go);
        }

        private void BuildWhiteSprite()
        {
            var tex = new Texture2D(2, 2);
            tex.SetPixels(new[] { Color.white, Color.white, Color.white, Color.white });
            tex.Apply();
            _whiteSprite = Sprite.Create(tex, new Rect(0, 0, 2, 2), new Vector2(0.5f, 0.5f));
        }

        private void EnsureEventSystem()
        {
            if (FindAnyObjectByType<EventSystem>() != null) return;
            var es = new GameObject("EventSystem");
            es.AddComponent<EventSystem>();
            es.AddComponent<InputSystemUIInputModule>();
        }

        private void BuildCanvas()
        {
            var cGo = new GameObject("GameShellCanvas");
            _canvas = cGo.AddComponent<Canvas>();
            _canvas.renderMode = RenderMode.ScreenSpaceCamera;
            _canvas.worldCamera = Camera.main;
            _canvas.planeDistance = 5f;
            _canvas.sortingOrder = 50;

            var scaler = cGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280f, 720f);
            scaler.matchWidthOrHeight = 0.5f;
            cGo.AddComponent<GraphicRaycaster>();

            BuildTitlePanel(cGo.transform);
            BuildHudPanel(cGo.transform);
            BuildPausePanel(cGo.transform);
            BuildEndPanel(cGo.transform);

            _flashOverlay = CreatePanel("FlashOverlay", cGo.transform, new Color(Palette.Accent.r, Palette.Accent.g, Palette.Accent.b, 0f));
            _flashOverlay.raycastTarget = false;
            StretchFull(_flashOverlay.rectTransform);

            _fadeOverlay = CreatePanel("FadeOverlay", cGo.transform, Palette.UiPanel);
            _fadeOverlay.raycastTarget = false;
            StretchFull(_fadeOverlay.rectTransform);
        }

        private void BuildTitlePanel(Transform parent)
        {
            var img = CreatePanel("TitlePanel", parent, new Color(Palette.UiPanel.r, Palette.UiPanel.g, Palette.UiPanel.b, 0.25f));
            StretchFull(img.rectTransform);
            _titlePanel = img.gameObject;

            var title = CreateText("TitleText", _titlePanel.transform, "CASTLE BUSTERS", 68f, Palette.Accent);
            title.fontStyle = FontStyles.Bold;
            title.rectTransform.anchorMin = new Vector2(0.5f, 0.64f);
            title.rectTransform.anchorMax = new Vector2(0.5f, 0.64f);
            title.rectTransform.sizeDelta = new Vector2(820f, 110f);

            var sub = CreateText("SubtitleText", _titlePanel.transform, "AIM, FIRE, DESTROY!  •  1v1 CASTLE SIEGE", 22f, Palette.UiText);
            sub.rectTransform.anchorMin = new Vector2(0.5f, 0.54f);
            sub.rectTransform.anchorMax = new Vector2(0.5f, 0.54f);
            sub.rectTransform.sizeDelta = new Vector2(720f, 40f);

            _titlePrompt = CreateText("PromptText", _titlePanel.transform, "CLICK OR PRESS ANY KEY TO BATTLE", 22f, Palette.UiText);
            _titlePrompt.rectTransform.anchorMin = new Vector2(0.5f, 0.22f);
            _titlePrompt.rectTransform.anchorMax = new Vector2(0.5f, 0.22f);
            _titlePrompt.rectTransform.sizeDelta = new Vector2(640f, 50f);
        }

        private void BuildHudPanel(Transform parent)
        {
            var root = new GameObject("HudPanel", typeof(RectTransform));
            root.transform.SetParent(parent, false);
            StretchFull(root.GetComponent<RectTransform>());
            _hudPanel = root;

            var bar = CreatePanel("TopBar", root.transform, new Color(Palette.UiPanel.r, Palette.UiPanel.g, Palette.UiPanel.b, 0.88f));
            bar.rectTransform.anchorMin = new Vector2(0f, 1f);
            bar.rectTransform.anchorMax = new Vector2(1f, 1f);
            bar.rectTransform.pivot = new Vector2(0.5f, 1f);
            bar.rectTransform.sizeDelta = new Vector2(0f, 68f);

            _playerPctText = CreateText("PlayerPct", bar.transform, "100%", 24f, Palette.PlayerTeam);
            _playerPctText.fontStyle = FontStyles.Bold;
            _playerPctText.rectTransform.anchorMin = new Vector2(0f, 0.5f);
            _playerPctText.rectTransform.anchorMax = new Vector2(0f, 0.5f);
            _playerPctText.rectTransform.anchoredPosition = new Vector2(60f, 0f);
            _playerPctText.rectTransform.sizeDelta = new Vector2(90f, 44f);

            var pBarBg = CreatePanel("PlayerBarBg", bar.transform, Palette.Shadow);
            pBarBg.rectTransform.anchorMin = new Vector2(0f, 0.5f);
            pBarBg.rectTransform.anchorMax = new Vector2(0f, 0.5f);
            pBarBg.rectTransform.anchoredPosition = new Vector2(270f, 0f);
            pBarBg.rectTransform.sizeDelta = new Vector2(300f, 22f);
            _playerBarFill = CreatePanel("PlayerBarFill", pBarBg.transform, Palette.PlayerTeam);
            _playerBarFill.type = Image.Type.Filled;
            _playerBarFill.fillMethod = Image.FillMethod.Horizontal;
            _playerBarFill.fillOrigin = (int)Image.OriginHorizontal.Left;
            StretchFull(_playerBarFill.rectTransform);

            _roundText = CreateText("RoundText", bar.transform, "VS  •  ROUND 1\nYOUR TURN", 18f, Palette.Accent);
            _roundText.fontStyle = FontStyles.Bold;
            _roundText.rectTransform.anchorMin = new Vector2(0.5f, 0.5f);
            _roundText.rectTransform.anchorMax = new Vector2(0.5f, 0.5f);
            _roundText.rectTransform.anchoredPosition = new Vector2(0f, 0f);
            _roundText.rectTransform.sizeDelta = new Vector2(220f, 56f);

            var eBarBg = CreatePanel("EnemyBarBg", bar.transform, Palette.Shadow);
            eBarBg.rectTransform.anchorMin = new Vector2(1f, 0.5f);
            eBarBg.rectTransform.anchorMax = new Vector2(1f, 0.5f);
            eBarBg.rectTransform.anchoredPosition = new Vector2(-310f, 0f);
            eBarBg.rectTransform.sizeDelta = new Vector2(300f, 22f);
            _enemyBarFill = CreatePanel("EnemyBarFill", eBarBg.transform, Palette.EnemyTeam);
            _enemyBarFill.type = Image.Type.Filled;
            _enemyBarFill.fillMethod = Image.FillMethod.Horizontal;
            _enemyBarFill.fillOrigin = (int)Image.OriginHorizontal.Right;
            StretchFull(_enemyBarFill.rectTransform);

            _enemyPctText = CreateText("EnemyPct", bar.transform, "100%", 24f, Palette.EnemyTeam);
            _enemyPctText.fontStyle = FontStyles.Bold;
            _enemyPctText.rectTransform.anchorMin = new Vector2(1f, 0.5f);
            _enemyPctText.rectTransform.anchorMax = new Vector2(1f, 0.5f);
            _enemyPctText.rectTransform.anchoredPosition = new Vector2(-115f, 0f);
            _enemyPctText.rectTransform.sizeDelta = new Vector2(90f, 44f);

            var pauseBtn = CreateButton("PauseBtn", bar.transform, "II", Palette.Shadow, () =>
            {
                SynthAudio.Instance?.PlayUiClick();
                CastleBattleManager.Instance?.TogglePause();
            });
            var pRt = pauseBtn.GetComponent<RectTransform>();
            pRt.anchorMin = new Vector2(1f, 0.5f);
            pRt.anchorMax = new Vector2(1f, 0.5f);
            pRt.anchoredPosition = new Vector2(-38f, 0f);
            pRt.sizeDelta = new Vector2(48f, 40f);

            for (int i = 0; i < 3; i++)
            {
                int idx = i;
                var card = CreatePanel($"UnitCard_{i}", root.transform, Palette.Shadow);
                card.rectTransform.anchorMin = new Vector2(0.5f, 0f);
                card.rectTransform.anchorMax = new Vector2(0.5f, 0f);
                card.rectTransform.pivot = new Vector2(0.5f, 0f);
                card.rectTransform.anchoredPosition = new Vector2((i - 1) * 190f, 52f);
                card.rectTransform.sizeDelta = new Vector2(174f, 58f);

                var btn = card.gameObject.AddComponent<Button>();
                btn.onClick.AddListener(() =>
                {
                    SynthAudio.Instance?.PlayUiClick();
                    CastleBattleManager.Instance?.SelectUnit(idx);
                });

                var inner = CreatePanel("Inner", card.transform, Palette.UiPanel);
                inner.rectTransform.anchorMin = Vector2.zero;
                inner.rectTransform.anchorMax = Vector2.one;
                inner.rectTransform.offsetMin = new Vector2(3f, 3f);
                inner.rectTransform.offsetMax = new Vector2(-3f, -3f);

                var lbl = CreateText("Label", inner.transform, $"[{i + 1}] UNIT", 16f, Palette.UiText);
                lbl.fontStyle = FontStyles.Bold;
                StretchFull(lbl.rectTransform);

                _cardBorders[i] = card;
                _cardLabels[i] = lbl;
            }

            var bottomBar = CreatePanel("BottomHint", root.transform, new Color(Palette.UiPanel.r, Palette.UiPanel.g, Palette.UiPanel.b, 0.78f));
            bottomBar.rectTransform.anchorMin = new Vector2(0.5f, 0f);
            bottomBar.rectTransform.anchorMax = new Vector2(0.5f, 0f);
            bottomBar.rectTransform.pivot = new Vector2(0.5f, 0f);
            bottomBar.rectTransform.anchoredPosition = new Vector2(0f, 10f);
            bottomBar.rectTransform.sizeDelta = new Vector2(960f, 32f);

            _aimText = CreateText("AimHint", bottomBar.transform, "AIM WITH MOUSE  |  1/2/3: UNIT  |  CLICK / SPACE: FIRE", 15f, Palette.UiText);
            StretchFull(_aimText.rectTransform);
        }

        private void BuildPausePanel(Transform parent)
        {
            var bg = CreatePanel("PausePanel", parent, new Color(Palette.UiPanel.r, Palette.UiPanel.g, Palette.UiPanel.b, 0.88f));
            StretchFull(bg.rectTransform);
            _pausePanel = bg.gameObject;

            var card = CreatePanel("PauseCard", _pausePanel.transform, Palette.Shadow);
            card.rectTransform.sizeDelta = new Vector2(420f, 400f);

            var hdr = CreateText("PauseHeader", card.transform, "PAUSED", 38f, Palette.Accent);
            hdr.fontStyle = FontStyles.Bold;
            hdr.rectTransform.anchoredPosition = new Vector2(0f, 145f);
            hdr.rectTransform.sizeDelta = new Vector2(360f, 50f);

            CreateSliderRow("MusicSlider", card.transform, "MUSIC", 75f, SynthAudio.MusicVol, v => SynthAudio.Instance?.SetMusicVolume(v));
            CreateSliderRow("SfxSlider", card.transform, "SFX", 20f, SynthAudio.SFXVol, v => SynthAudio.Instance?.SetSFXVolume(v));

            var resumeBtn = CreateButton("ResumeBtn", card.transform, "RESUME", Palette.Accent, () =>
            {
                SynthAudio.Instance?.PlayUiClick();
                CastleBattleManager.Instance?.Resume();
            });
            resumeBtn.GetComponent<RectTransform>().anchoredPosition = new Vector2(0f, -55f);

            var restartBtn = CreateButton("RestartBtn", card.transform, "RESTART", Palette.Timber, () =>
            {
                SynthAudio.Instance?.PlayUiClick();
                CastleBattleManager.Instance?.Restart();
            });
            restartBtn.GetComponent<RectTransform>().anchoredPosition = new Vector2(0f, -115f);
        }

        private void BuildEndPanel(Transform parent)
        {
            var card = CreatePanel("EndPanel", parent, new Color(Palette.UiPanel.r, Palette.UiPanel.g, Palette.UiPanel.b, 0.92f));
            card.rectTransform.sizeDelta = new Vector2(480f, 320f);
            _endPanel = card.gameObject;

            _endTitleText = CreateText("EndTitle", card.transform, "VICTORY!", 44f, Palette.Accent);
            _endTitleText.fontStyle = FontStyles.Bold;
            _endTitleText.rectTransform.anchoredPosition = new Vector2(0f, 90f);
            _endTitleText.rectTransform.sizeDelta = new Vector2(440f, 64f);

            _endStatsText = CreateText("EndStats", card.transform, "SCORE: 0", 24f, Palette.UiText);
            _endStatsText.rectTransform.anchoredPosition = new Vector2(0f, 15f);
            _endStatsText.rectTransform.sizeDelta = new Vector2(420f, 80f);

            var restartBtn = CreateButton("EndRestartBtn", card.transform, "PLAY AGAIN", Palette.Accent, () =>
            {
                SynthAudio.Instance?.PlayUiClick();
                CastleBattleManager.Instance?.Restart();
            });
            restartBtn.GetComponent<RectTransform>().anchoredPosition = new Vector2(0f, -85f);
        }

        private Image CreatePanel(string name, Transform parent, Color color)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Image));
            go.transform.SetParent(parent, false);
            var img = go.GetComponent<Image>();
            img.sprite = _whiteSprite;
            img.color = color;
            return img;
        }

        private TextMeshProUGUI CreateText(string name, Transform parent, string text, float size, Color color)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(TextMeshProUGUI));
            go.transform.SetParent(parent, false);
            var tmp = go.GetComponent<TextMeshProUGUI>();
            tmp.text = text;
            tmp.fontSize = size;
            tmp.color = color;
            tmp.alignment = TextAlignmentOptions.Center;
            return tmp;
        }

        private Button CreateButton(string name, Transform parent, string label, Color bgColor, UnityEngine.Events.UnityAction onClick)
        {
            var img = CreatePanel(name, parent, bgColor);
            img.rectTransform.sizeDelta = new Vector2(240f, 46f);
            var btn = img.gameObject.AddComponent<Button>();
            btn.onClick.AddListener(onClick);
            var txt = CreateText("Label", img.transform, label, 20f, Palette.UiText);
            txt.fontStyle = FontStyles.Bold;
            StretchFull(txt.rectTransform);
            return btn;
        }

        private void CreateSliderRow(string name, Transform parent, string label, float yPos, float initialValue, UnityEngine.Events.UnityAction<float> onChanged)
        {
            var row = new GameObject(name, typeof(RectTransform));
            row.transform.SetParent(parent, false);
            var rowRt = row.GetComponent<RectTransform>();
            rowRt.anchoredPosition = new Vector2(0f, yPos);
            rowRt.sizeDelta = new Vector2(340f, 36f);

            var lbl = CreateText("Label", row.transform, label, 18f, Palette.UiText);
            lbl.alignment = TextAlignmentOptions.Left;
            lbl.rectTransform.anchoredPosition = new Vector2(-110f, 0f);
            lbl.rectTransform.sizeDelta = new Vector2(100f, 32f);

            var bg = CreatePanel("Bg", row.transform, Palette.UiPanel);
            bg.rectTransform.anchoredPosition = new Vector2(55f, 0f);
            bg.rectTransform.sizeDelta = new Vector2(200f, 14f);

            var fillArea = new GameObject("FillArea", typeof(RectTransform));
            fillArea.transform.SetParent(bg.transform, false);
            StretchFull(fillArea.GetComponent<RectTransform>());

            var fill = CreatePanel("Fill", fillArea.transform, Palette.Accent);
            StretchFull(fill.rectTransform);

            var handle = CreatePanel("Handle", bg.transform, Palette.UiText);
            handle.rectTransform.sizeDelta = new Vector2(18f, 24f);

            var slider = row.AddComponent<Slider>();
            slider.fillRect = fill.rectTransform;
            slider.handleRect = handle.rectTransform;
            slider.minValue = 0f;
            slider.maxValue = 1f;
            slider.value = initialValue;
            slider.onValueChanged.AddListener(onChanged);
        }

        private static void StretchFull(RectTransform rt)
        {
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = Vector2.zero;
            rt.offsetMax = Vector2.zero;
        }
    }
}
