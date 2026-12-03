using UnityEngine;

namespace CastleBusters
{
    /// <summary>
    /// Single source of truth for all colors in Castle Busters.
    /// </summary>
    public static class Palette
    {
        public static readonly Color Floor = Hex("#5E7848");
        public static readonly Color FloorTrim = Hex("#475C36");
        public static readonly Color Stone = Hex("#C9BFA8");
        public static readonly Color StoneDark = Hex("#9E947E");
        public static readonly Color Timber = Hex("#8C5835");
        public static readonly Color DarkIron = Hex("#2B303A");
        public static readonly Color Shadow = Hex("#3B4B6B");
        public static readonly Color Accent = Hex("#F2A922");
        public static readonly Color Danger = Hex("#D94436");

        public static readonly Color PlayerTeam = Hex("#2B7DE9");
        public static readonly Color EnemyTeam = Hex("#D94436");
        public static readonly Color ArcherGreen = Hex("#48A868");
        public static readonly Color BomberOrange = Hex("#F28C28");
        public static readonly Color WreckerPurple = Hex("#8E5CE6");

        public static readonly Color SkyTop = Hex("#5B8EC9");
        public static readonly Color SkyHorizon = Hex("#D9E4EC");
        public static readonly Color KeyLight = Hex("#FFE6C2");
        public static readonly Color AmbientSky = Hex("#7BA3D1");
        public static readonly Color AmbientEquator = Hex("#B8C4CC");
        public static readonly Color AmbientGround = Hex("#4A3B2C");
        public static readonly Color UiPanel = Hex("#1F2430");
        public static readonly Color UiText = Hex("#F4EFE6");

        private static Color Hex(string hex)
        {
            if (ColorUtility.TryParseHtmlString(hex, out var c))
                return c;
            return Color.magenta;
        }
    }
}
