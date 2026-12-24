# Terminal de J3 comme dans Brume : suggestions de l'historique, menu Tab et commandes colorées.
# Chargé par le .zshrc dans le terminal de J3 seulement ; ce que le .zshrc a déjà réglé reste tel quel.
[[ "$TERM_PROGRAM" == t3code && -o interactive ]] || return 0

() {
  local dossier
  for dossier in /opt/homebrew/share /usr/local/share /Applications/Brume.app/Contents/Resources/zsh; do
    if (( ! ${+functions[_zsh_autosuggest_start]} )) && [[ -r "$dossier/zsh-autosuggestions/zsh-autosuggestions.zsh" ]]; then
      source "$dossier/zsh-autosuggestions/zsh-autosuggestions.zsh"
    fi
  done

  for dossier in /opt/homebrew/share/zsh/site-functions /usr/local/share/zsh/site-functions; do
    [[ -d "$dossier" ]] && (( ! ${fpath[(Ie)$dossier]} )) && fpath=("$dossier" $fpath)
  done
  if (( ! ${+_comps} )); then
    local cache="$HOME/Library/Caches/j3-code"
    command mkdir -p "$cache"
    autoload -Uz compinit && compinit -i -d "$cache/zcompdump-$ZSH_VERSION"
  fi

  _j3_zstyle() { zstyle -L "$1" "$2" >/dev/null || zstyle "$@" }
  _j3_zstyle ':completion:*' menu select
  _j3_zstyle ':completion:*' matcher-list 'm:{a-z}={A-Za-z}'
  _j3_zstyle ':completion:*' group-name ''
  _j3_zstyle ':completion:*' list-colors 'di=34' 'ln=36'
  _j3_zstyle ':completion:*' list-dirs-first true
  _j3_zstyle ':completion:*:descriptions' format '%F{8}%d%f'
  # Une longue liste défile au lieu de demander s'il faut tout afficher.
  _j3_zstyle ':completion:*:default' list-prompt '%S%M%s'
  _j3_zstyle ':completion:*:default' select-prompt '%S%M%s'
  unfunction _j3_zstyle

  zmodload zsh/complist
  [[ "$(bindkey -M menuselect '^[[Z')" == *undefined-key ]] && bindkey -M menuselect '^[[Z' reverse-menu-complete
  [[ "$(bindkey -M menuselect '^[')" == *undefined-key ]] && bindkey -M menuselect '^[' send-break

  # La coloration se charge en dernier : elle enveloppe les raccourcis déjà posés.
  for dossier in /opt/homebrew/share /usr/local/share /Applications/Brume.app/Contents/Resources/zsh; do
    if (( ! ${+ZSH_HIGHLIGHT_VERSION} )) && [[ -r "$dossier/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh" ]]; then
      source "$dossier/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh"
    fi
  done
  return 0
}
