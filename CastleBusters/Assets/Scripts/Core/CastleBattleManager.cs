using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;

namespace CastleBusters
{
    public enum BattleState
    {
        Ready,
        PlayerTurn,
        ProjectileInFlight,
        EnemyTurn,
        Paused,
        Won,
        Lost
    }

    /// <summary>
    /// Single owner of 1v1 Castle Busters battle: mouse/keyboard aiming, unit selection,
    /// castle integrity %, round counter, and enemy AI turn.
    /// </summary>
    public class CastleBattleManager : MonoBehaviour
    {
        public static CastleBattleManager Instance { get; private set; }

        [SerializeField] private Material projectileMaterial;
        [SerializeField] private Material dotMaterial;

        public BattleState State { get; private set; } = BattleState.Ready;
        public int Score { get; private set; }
        public int RoundNumber { get; private set; } = 1;
        public int SelectedUnitIndex { get; private set; }
        public float AimPitch { get; private set; } = 18f;
        public float AimSpeed { get; private set; } = 16.5f;

        public IReadOnlyList<CastleUnit> PlayerUnits => _playerUnits;
        public IReadOnlyList<CastleUnit> EnemyUnits => _enemyUnits;

        public event Action<BattleState> StateChanged;
        public event Action StatsChanged;
        public event Action<Vector3, int, bool> FloatingTextRequested;

        private readonly List<CastleUnit> _playerUnits = new();
        private readonly List<CastleUnit> _enemyUnits = new();
        private readonly List<DestructibleBrick> _playerBricks = new();
        private readonly List<DestructibleBrick> _enemyBricks = new();
        private float _playerMaxIntegrity;
        private float _enemyMaxIntegrity;

        private Transform[] _dots;
        private BattleState _prePauseState;
        private TeamSide _lastShooterTeam;
        private float _flightSafetyTimer;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            Time.timeScale = 1f;
            CreateTrajectoryDots();
        }

        public void RegisterUnit(CastleUnit unit)
        {
            if (unit.Team == TeamSide.Player)
            {
                _playerUnits.Add(unit);
                _playerMaxIntegrity += unit.MaxHp;
            }
            else
            {
                _enemyUnits.Add(unit);
                _enemyMaxIntegrity += unit.MaxHp;
            }
            SelectFirstLivingUnit();
            StatsChanged?.Invoke();
        }

        public void RegisterBrick(DestructibleBrick brick)
        {
            if (brick.OwnerTeam == TeamSide.Player)
            {
                _playerBricks.Add(brick);
                _playerMaxIntegrity += brick.MaxHp;
            }
            else
            {
                _enemyBricks.Add(brick);
                _enemyMaxIntegrity += brick.MaxHp;
            }
            StatsChanged?.Invoke();
        }

        public int GetCastlePercent(TeamSide side)
        {
            float maxVal = side == TeamSide.Player ? _playerMaxIntegrity : _enemyMaxIntegrity;
            if (maxVal <= 0f) return 100;
            float cur = 0f;
            var units = side == TeamSide.Player ? _playerUnits : _enemyUnits;
            var bricks = side == TeamSide.Player ? _playerBricks : _enemyBricks;
            for (int i = 0; i < units.Count; i++)
                if (units[i] != null && units[i].IsAlive) cur += units[i].CurrentHp;
            for (int i = 0; i < bricks.Count; i++)
                if (bricks[i] != null && !bricks[i].IsBroken) cur += bricks[i].CurrentHp;
            return Mathf.Clamp(Mathf.RoundToInt((cur / maxVal) * 100f), 0, 100);
        }

        public void NotifyDamage(Vector3 worldPos, int dmg)
        {
            StatsChanged?.Invoke();
            FloatingTextRequested?.Invoke(worldPos, dmg, true);
        }

        public void OnBrickBroken(DestructibleBrick brick)
        {
            StatsChanged?.Invoke();
        }

        public void OnUnitDied(CastleUnit unit)
        {
            if (unit.Team == TeamSide.Enemy)
                AddScore(unit.transform.position, 500);

            if (State == BattleState.Won || State == BattleState.Lost) return;

            int enemyAlive = CountAlive(_enemyUnits);
            int playerAlive = CountAlive(_playerUnits);
            StatsChanged?.Invoke();

            if (enemyAlive <= 0 && _enemyUnits.Count > 0)
                SetState(BattleState.Won);
            else if (playerAlive <= 0 && _playerUnits.Count > 0)
                SetState(BattleState.Lost);
            else if (unit == GetSelectedPlayerUnit())
                SelectFirstLivingUnit();
        }

        public void StartBattle()
        {
            if (State != BattleState.Ready) return;
            Time.timeScale = 1f;
            SelectFirstLivingUnit();
            SetState(BattleState.PlayerTurn);
        }

        public void TogglePause()
        {
            if (State == BattleState.Paused)
            {
                Time.timeScale = 1f;
                SetState(_prePauseState);
            }
            else if (State == BattleState.PlayerTurn || State == BattleState.ProjectileInFlight || State == BattleState.EnemyTurn)
            {
                _prePauseState = State;
                Time.timeScale = 0f;
                SetState(BattleState.Paused);
            }
        }

        public void Resume()
        {
            if (State == BattleState.Paused)
            {
                Time.timeScale = 1f;
                SetState(_prePauseState);
            }
        }

        public void Restart()
        {
            Time.timeScale = 1f;
            Instance = null;
            SynthAudio.ResetStatics();
            SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        }

        public void SelectUnit(int index)
        {
            if (index < 0 || index >= _playerUnits.Count) return;
            if (!_playerUnits[index].IsAlive) return;
            SelectedUnitIndex = index;
            for (int i = 0; i < _playerUnits.Count; i++)
                _playerUnits[i].SetSelected(i == SelectedUnitIndex && State == BattleState.PlayerTurn);
            StatsChanged?.Invoke();
        }

        public CastleUnit GetSelectedPlayerUnit()
        {
            if (SelectedUnitIndex >= 0 && SelectedUnitIndex < _playerUnits.Count && _playerUnits[SelectedUnitIndex].IsAlive)
                return _playerUnits[SelectedUnitIndex];
            return null;
        }

        public void AddScore(Vector3 pos, int pts)
        {
            Score += pts;
            StatsChanged?.Invoke();
            FloatingTextRequested?.Invoke(pos, pts, false);
        }

        public int CountAlive(List<CastleUnit> list)
        {
            int c = 0;
            for (int i = 0; i < list.Count; i++)
                if (list[i] != null && list[i].IsAlive) c++;
            return c;
        }

        private void SelectFirstLivingUnit()
        {
            for (int i = 0; i < _playerUnits.Count; i++)
            {
                if (_playerUnits[i] != null && _playerUnits[i].IsAlive)
                {
                    SelectedUnitIndex = i;
                    break;
                }
            }
            for (int i = 0; i < _playerUnits.Count; i++)
            {
                if (_playerUnits[i] != null)
                    _playerUnits[i].SetSelected(i == SelectedUnitIndex && State == BattleState.PlayerTurn);
            }
        }

        private void Update()
        {
            if (State == BattleState.ProjectileInFlight)
            {
                SetDotsVisible(false);
                _flightSafetyTimer -= Time.deltaTime;
                if (_flightSafetyTimer <= 0f)
                    NotifyProjectileFinished();
                return;
            }

            if (State != BattleState.PlayerTurn)
            {
                SetDotsVisible(false);
                return;
            }

            HandlePlayerTurnInput();
            UpdateTrajectoryDots();
        }

        private void HandlePlayerTurnInput()
        {
            var kb = Keyboard.current;
            float dt = Time.deltaTime;
            if (kb != null)
            {
                if (kb.digit1Key.wasPressedThisFrame) SelectUnit(0);
                if (kb.digit2Key.wasPressedThisFrame) SelectUnit(1);
                if (kb.digit3Key.wasPressedThisFrame) SelectUnit(2);

                if (kb.wKey.isPressed || kb.upArrowKey.isPressed) AimPitch += 36f * dt;
                if (kb.sKey.isPressed || kb.downArrowKey.isPressed) AimPitch -= 36f * dt;
                if (kb.dKey.isPressed || kb.rightArrowKey.isPressed || kb.eKey.isPressed) AimSpeed += 12f * dt;
                if (kb.aKey.isPressed || kb.leftArrowKey.isPressed || kb.qKey.isPressed) AimSpeed -= 12f * dt;
            }

            var mouse = Mouse.current;
            var unit = GetSelectedPlayerUnit();
            if (mouse != null && Camera.main != null && unit != null &&
                mouse.delta.ReadValue().sqrMagnitude > 0.25f &&
                (EventSystem.current == null || !EventSystem.current.IsPointerOverGameObject()))
            {
                // Ballistic cursor aiming: the trajectory arc lands directly on the mouse cursor!
                Vector2 mp = mouse.position.ReadValue();
                Vector3 worldMouse = Camera.main.ScreenToWorldPoint(new Vector3(mp.x, mp.y, Mathf.Abs(Camera.main.transform.position.z)));
                float dx = worldMouse.x - unit.MuzzlePos.x;
                float dy = worldMouse.y - unit.MuzzlePos.y;
                if (dx > 1.5f)
                {
                    float flightTime = Mathf.Clamp(dx / 15f, 0.55f, 1.35f);
                    float vx = dx / flightTime;
                    float vy = (dy - 0.5f * Physics.gravity.y * flightTime * flightTime) / flightTime;
                    AimPitch = Mathf.Clamp(Mathf.Atan2(vy, vx) * Mathf.Rad2Deg, 4f, 72f);
                    AimSpeed = Mathf.Clamp(Mathf.Sqrt(vx * vx + vy * vy), 10f, 36f);
                }
            }

            AimPitch = Mathf.Clamp(AimPitch, 4f, 72f);
            AimSpeed = Mathf.Clamp(AimSpeed, 10f, 36f);

            bool fire = (kb != null && kb.spaceKey.wasPressedThisFrame) ||
                        (mouse != null && mouse.leftButton.wasPressedThisFrame &&
                         (EventSystem.current == null || !EventSystem.current.IsPointerOverGameObject()));

            if (fire)
                FirePlayerShot();
        }

        public bool FirePlayerShot()
        {
            if (State != BattleState.PlayerTurn) return false;
            var unit = GetSelectedPlayerUnit();
            if (unit == null) return false;

            float rad = AimPitch * Mathf.Deg2Rad;
            Vector3 vel = new Vector3(Mathf.Cos(rad), Mathf.Sin(rad), 0f) * AimSpeed;

            _lastShooterTeam = TeamSide.Player;
            _flightSafetyTimer = 5.5f;
            SetState(BattleState.ProjectileInFlight);
            unit.Fire(vel, projectileMaterial);
            return true;
        }

        public void NotifyProjectileFinished()
        {
            if (State != BattleState.ProjectileInFlight) return;

            if (CountAlive(_enemyUnits) <= 0)
            {
                SetState(BattleState.Won);
                return;
            }
            if (CountAlive(_playerUnits) <= 0)
            {
                SetState(BattleState.Lost);
                return;
            }

            if (_lastShooterTeam == TeamSide.Player)
            {
                SetState(BattleState.EnemyTurn);
                StartCoroutine(EnemyTurnRoutine());
            }
            else
            {
                RoundNumber++;
                SelectFirstLivingUnit();
                SetState(BattleState.PlayerTurn);
                StatsChanged?.Invoke();
            }
        }

        private IEnumerator EnemyTurnRoutine()
        {
            yield return new WaitForSeconds(0.85f);
            if (State != BattleState.EnemyTurn) yield break;

            CastleUnit shooter = PickRandomAlive(_enemyUnits);
            CastleUnit target = PickRandomAlive(_playerUnits);
            if (shooter == null || target == null)
            {
                SetState(CountAlive(_enemyUnits) <= 0 ? BattleState.Won : BattleState.Lost);
                yield break;
            }

            Vector3 start = shooter.MuzzlePos;
            Vector3 dest = target.transform.position + new Vector3(UnityEngine.Random.Range(-1.0f, 1.0f), UnityEngine.Random.Range(-0.4f, 1.0f), 0f);
            Vector3 vel = ComputeBallisticVelocity(start, dest, 1.25f);

            _lastShooterTeam = TeamSide.Enemy;
            _flightSafetyTimer = 5.5f;
            SetState(BattleState.ProjectileInFlight);
            shooter.Fire(vel, projectileMaterial);
        }

        private static Vector3 ComputeBallisticVelocity(Vector3 start, Vector3 end, float flightTime)
        {
            Vector3 diff = end - start;
            Vector3 g = Physics.gravity;
            return (diff - 0.5f * g * (flightTime * flightTime)) / flightTime;
        }

        private static CastleUnit PickRandomAlive(List<CastleUnit> list)
        {
            var alive = new List<CastleUnit>();
            for (int i = 0; i < list.Count; i++)
                if (list[i] != null && list[i].IsAlive) alive.Add(list[i]);
            return alive.Count == 0 ? null : alive[UnityEngine.Random.Range(0, alive.Count)];
        }

        private void CreateTrajectoryDots()
        {
            const int count = 14;
            _dots = new Transform[count];
            var root = new GameObject("AimDots").transform;
            root.SetParent(transform, false);
            for (int i = 0; i < count; i++)
            {
                var d = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                var col = d.GetComponent<Collider>();
                if (col != null) { col.enabled = false; Destroy(col); }
                d.transform.SetParent(root, false);
                d.transform.localScale = Vector3.one * Mathf.Lerp(0.24f, 0.08f, (float)i / (count - 1));
                if (dotMaterial != null) d.GetComponent<MeshRenderer>().sharedMaterial = dotMaterial;
                _dots[i] = d.transform;
            }
        }

        private void SetDotsVisible(bool v)
        {
            if (_dots == null) return;
            for (int i = 0; i < _dots.Length; i++)
                if (_dots[i] != null && _dots[i].gameObject.activeSelf != v)
                    _dots[i].gameObject.SetActive(v);
        }

        private void UpdateTrajectoryDots()
        {
            var unit = GetSelectedPlayerUnit();
            if (unit == null)
            {
                SetDotsVisible(false);
                return;
            }
            SetDotsVisible(true);
            float rad = AimPitch * Mathf.Deg2Rad;
            Vector3 vel = new Vector3(Mathf.Cos(rad), Mathf.Sin(rad), 0f) * AimSpeed;
            Vector3 start = unit.MuzzlePos;
            Vector3 g = Physics.gravity;
            for (int i = 0; i < _dots.Length; i++)
            {
                float t = (i + 1) * 0.07f;
                Vector3 p = start + vel * t + 0.5f * g * (t * t);
                _dots[i].position = p;
                _dots[i].gameObject.SetActive(p.y > 0.05f);
            }
        }

        private void SetState(BattleState next)
        {
            if (State == next) return;
            State = next;
            for (int i = 0; i < _playerUnits.Count; i++)
                if (_playerUnits[i] != null)
                    _playerUnits[i].SetSelected(i == SelectedUnitIndex && State == BattleState.PlayerTurn);
            StateChanged?.Invoke(next);
        }

        public void ForceWinForTest()
        {
            SetState(BattleState.Won);
        }
    }
}
