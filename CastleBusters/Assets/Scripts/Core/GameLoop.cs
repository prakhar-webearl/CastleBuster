using System;
using System.Collections;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace CastleBusters
{
    public enum RunState
    {
        Ready,
        Playing,
        Paused,
        Won,
        Lost
    }

    /// <summary>
    /// Single owner of Castle Busters run state, score, shots, and targets.
    /// </summary>
    public class GameLoop : MonoBehaviour
    {
        public static GameLoop Instance { get; private set; }

        [Header("Run Rules")]
        [SerializeField] private int startingShots = 8;

        public RunState State { get; private set; } = RunState.Ready;
        public int Score { get; private set; }
        public int ShotsRemaining { get; private set; }
        public int TargetsTotal { get; private set; }
        public int TargetsDestroyed { get; private set; }
        public bool ShotInFlight { get; private set; }

        public event Action<RunState> StateChanged;
        public event Action StatsChanged;
        public event Action<Vector3, int, bool> ScoreAwarded;

        private Coroutine _hitStopCoroutine;
        private float _settleCheckTimer;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            ShotsRemaining = startingShots;
            Time.timeScale = 1f;
        }

        public void RegisterTarget()
        {
            TargetsTotal++;
            StatsChanged?.Invoke();
        }

        public void StartRun()
        {
            if (State != RunState.Ready) return;
            Time.timeScale = 1f;
            SetState(RunState.Playing);
        }

        public void TogglePause()
        {
            if (State == RunState.Playing)
            {
                Time.timeScale = 0f;
                SetState(RunState.Paused);
            }
            else if (State == RunState.Paused)
            {
                Time.timeScale = 1f;
                SetState(RunState.Playing);
            }
        }

        public void Resume()
        {
            if (State == RunState.Paused)
            {
                Time.timeScale = 1f;
                SetState(RunState.Playing);
            }
        }

        public bool CanFire()
        {
            return State == RunState.Playing && ShotsRemaining > 0 && !ShotInFlight;
        }

        public void OnShotFired()
        {
            if (State != RunState.Playing) return;
            ShotsRemaining = Mathf.Max(0, ShotsRemaining - 1);
            ShotInFlight = true;
            _settleCheckTimer = 3.5f;
            StatsChanged?.Invoke();
        }

        public void NotifyProjectileSettled()
        {
            ShotInFlight = false;
            CheckLoseCondition();
        }

        public void OnBlockDamaged(Vector3 pos, int points)
        {
            if (State != RunState.Playing && State != RunState.Won) return;
            Score += points;
            StatsChanged?.Invoke();
            ScoreAwarded?.Invoke(pos, points, false);
        }

        public void OnTargetDestroyed(Vector3 pos, int points)
        {
            if (State != RunState.Playing) return;
            TargetsDestroyed++;
            Score += points;
            StatsChanged?.Invoke();
            ScoreAwarded?.Invoke(pos, points, true);
            TriggerHitStop(0.06f);

            if (TargetsDestroyed >= TargetsTotal && TargetsTotal > 0)
            {
                Score += ShotsRemaining * 250;
                StatsChanged?.Invoke();
                Win();
            }
        }

        public void Win()
        {
            if (State != RunState.Playing) return;
            Time.timeScale = 1f;
            SetState(RunState.Won);
        }

        public void Lose()
        {
            if (State != RunState.Playing) return;
            Time.timeScale = 1f;
            SetState(RunState.Lost);
        }

        public void Restart()
        {
            Time.timeScale = 1f;
            Instance = null;
            SynthAudio.ResetStatics();
            SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        }

        private void Update()
        {
            if (State == RunState.Playing && ShotInFlight)
            {
                _settleCheckTimer -= Time.deltaTime;
                if (_settleCheckTimer <= 0f)
                {
                    ShotInFlight = false;
                    CheckLoseCondition();
                }
            }
        }

        private void CheckLoseCondition()
        {
            if (State == RunState.Playing && ShotsRemaining <= 0 && TargetsDestroyed < TargetsTotal)
            {
                Lose();
            }
        }

        public void TriggerHitStop(float unscaledDuration)
        {
            if (_hitStopCoroutine != null)
                StopCoroutine(_hitStopCoroutine);
            _hitStopCoroutine = StartCoroutine(HitStopRoutine(unscaledDuration));
        }

        private IEnumerator HitStopRoutine(float unscaledDuration)
        {
            if (State != RunState.Playing) yield break;
            Time.timeScale = 0.05f;
            yield return new WaitForSecondsRealtime(unscaledDuration);
            if (State == RunState.Playing)
                Time.timeScale = 1f;
            _hitStopCoroutine = null;
        }

        private void SetState(RunState next)
        {
            if (State == next) return;
            State = next;
            StateChanged?.Invoke(next);
        }

        // Verification / debug helpers for automated playmode checks
        public void ForceTargetsRemaining(int destroyed)
        {
            TargetsDestroyed = Mathf.Clamp(destroyed, 0, TargetsTotal);
            StatsChanged?.Invoke();
            if (TargetsDestroyed >= TargetsTotal && TargetsTotal > 0)
                Win();
        }
    }
}
