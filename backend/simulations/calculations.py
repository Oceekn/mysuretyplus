import pandas as pd
import numpy as np
from scipy.stats import poisson
from tqdm import tqdm
import matplotlib.pyplot as plt
import seaborn as sns
from matplotlib.patches import Rectangle

def calculer_somme(df):
    """
    Calcule la somme totale par transaction: (denomination * quantity)
    
    Args:
        df: DataFrame avec les colonnes de montants
        
    Returns:
        list: Liste des sommes calculées pour chaque ligne
    """
    try:
        sommes = []
        
        # Colonnes à exclure selon les spécifications exactes
        colonnes_a_exclure = ['ref_date', 'interval', 'SDATE', 'INTERVAL', 'SUM_CENTS_PRINCIPAL']
        
        # Identifier les colonnes numériques (montants)
        colonnes_numeriques = []
        for col in df.columns:
            if col not in colonnes_a_exclure:
                try:
                    float(col)  # Vérifier si c'est un nombre
                    colonnes_numeriques.append(col)
                except ValueError:
                    continue  # Ignorer les colonnes non numériques
        
        # Sélectionner seulement les colonnes numériques
        df_a_calculer = df[colonnes_numeriques]
        
        # Calculer la somme pour chaque ligne
        for index, ligne in df_a_calculer.iterrows():
            somme_ligne_actuelle = 0
            for nom_colonne, valeur_cellule in ligne.items():
                try:
                    valeur_entete = float(nom_colonne)  # Montant (50, 100, 200, etc.)
                    valeur_numerique_cellule = float(valeur_cellule)  # Quantité
                    somme_ligne_actuelle += valeur_entete * valeur_numerique_cellule
                except (ValueError, TypeError):
                    continue  # Ignorer les valeurs non numériques
            
            sommes.append(somme_ligne_actuelle)
        
        return sommes
        
    except Exception as e:
        print(f"Erreur dans calculer_somme: {e}")
        return []

def provision(df_lending, df_recovery):
    """
    Calcule la provision en utilisant la logique exacte fournie
    """
    try:
        sommes_lending = calculer_somme(df_lending)
        sommes_recovery = calculer_somme(df_recovery)
        
        if not sommes_lending or not sommes_recovery:
            return 0
        
        # S'assurer que les deux listes ont la même longueur
        min_length = min(len(sommes_lending), len(sommes_recovery))
        sommes_lending = sommes_lending[:min_length]
        sommes_recovery = sommes_recovery[:min_length]
        
        resultats_finaux = []
        resultat_precedent = 0
        
        for i in range(len(sommes_lending)):
            difference_ligne_actuelle = sommes_lending[i] - sommes_recovery[i]
            resultat_cumulatif = resultat_precedent + difference_ligne_actuelle
            resultats_finaux.append(resultat_cumulatif)
            resultat_precedent = resultat_cumulatif
        
        if not resultats_finaux:
            return 0
        
        prov = max(resultats_finaux)
        return prov
    
    except Exception as e:
        print(f"Erreur dans provision: {e}")
        return 0

def montecarlo(df: pd.DataFrame) -> pd.DataFrame:
    """
    Rééchantillonnage Monte Carlo avec distribution de Poisson
    
    Args:
        df: DataFrame d'entrée
        
    Returns:
        pd.DataFrame: DataFrame rééchantillonné
    """
    try:
        n_row = df.shape[0]
        n_col = df.shape[1]
        
        # Gérer les deux cas possibles pour les colonnes de date/interval
        if 'ref_date' in df.columns and 'interval' in df.columns:
            data_index = df.iloc[:, :2]  # ref_date, interval
            interval_col = 'interval'
        elif 'SDATE' in df.columns and 'INTERVAL' in df.columns:
            data_index = df.iloc[:, :2]  # SDATE, INTERVAL
            interval_col = 'INTERVAL'
        else:
            # Fallback: prendre les 2 premières colonnes
            data_index = df.iloc[:, :2]
            interval_col = df.columns[1] if len(df.columns) > 1 else df.columns[0]
        
        data_value = np.zeros((n_row, n_col - 2))
        
        # Obtenir les intervalles uniques
        intervals = df[interval_col].unique()
        intervals.sort()
        
        for i in intervals:
            temp = df[df[interval_col] == i]
            temp = temp.iloc[:, 2:]  # Exclure les colonnes de date/interval
            
            lines = [len(intervals) * n + i for n in range(temp.shape[0])]
            
            for j in range(temp.shape[1]):
                items = temp.iloc[:, j]
                
                # Calculer lambda pour Poisson
                lambda_hat = np.mean(items)
                
                # Vérifier que lambda est positif
                if lambda_hat > 0:
                    try:
                        # Utiliser Poisson si possible
                        values = np.random.poisson(lam=lambda_hat, size=temp.shape[0])
                    except:
                        # Fallback vers choice si Poisson échoue
                        values = np.random.choice(items, size=temp.shape[0], replace=True)
                else:
                    # Si lambda <= 0, utiliser choice
                    values = np.random.choice(items, size=temp.shape[0], replace=True)
                
                data_value[lines, j] = values
        
        data_value = pd.DataFrame(data_value, columns=df.columns[2:])
        data_final = pd.concat([data_index, data_value], axis=1)
        
        return data_final
        
    except Exception as e:
        print(f"Erreur dans montecarlo: {e}")
        return df  # Retourner le DataFrame original en cas d'erreur

def bootstrap(df: pd.DataFrame) -> pd.DataFrame:
    """
    Rééchantillonnage Bootstrap avec remplacement
    
    Args:
        df: DataFrame d'entrée
        
    Returns:
        pd.DataFrame: DataFrame rééchantillonné
    """
    try:
        n_row = df.shape[0]
        n_col = df.shape[1]
        
        # Gérer les deux cas possibles pour les colonnes de date/interval
        if 'ref_date' in df.columns and 'interval' in df.columns:
            data_index = df.iloc[:, :2]  # ref_date, interval
            interval_col = 'interval'
        elif 'SDATE' in df.columns and 'INTERVAL' in df.columns:
            data_index = df.iloc[:, :2]  # SDATE, INTERVAL
            interval_col = 'INTERVAL'
        else:
            # Fallback: prendre les 2 premières colonnes
            data_index = df.iloc[:, :2]
            interval_col = df.columns[1] if len(df.columns) > 1 else df.columns[0]
        
        data_value = np.zeros((n_row, n_col - 2))
        
        # Obtenir les intervalles uniques
        intervals = df[interval_col].unique()
        intervals.sort()
        
        for i in intervals:
            temp = df[df[interval_col] == i]
            temp = temp.iloc[:, 2:]  # Exclure les colonnes de date/interval
            
            lines = [len(intervals) * n + i for n in range(temp.shape[0])]
            
            for j in range(temp.shape[1]):
                items = temp.iloc[:, j]
                # Rééchantillonnage avec remplacement
                values = np.random.choice(items, size=temp.shape[0], replace=True)
                data_value[lines, j] = values
        
        data_value = pd.DataFrame(data_value, columns=df.columns[2:])
        data_final = pd.concat([data_index, data_value], axis=1)
        
        return data_final
        
    except Exception as e:
        print(f"Erreur dans bootstrap: {e}")
        return df  # Retourner le DataFrame original en cas d'erreur

def estimation(lending_df, recovery_df, alpha=0.95, N=10000, method="Montecarlo"):
    """
    Fonction principale d'estimation avec génération de fichiers CSV
    
    Args:
        lending_df: DataFrame des emprunts
        recovery_df: DataFrame des remboursements
        alpha: Niveau de confiance (défaut: 0.95)
        N: Nombre d'échantillons (défaut: 10000)
        method: Méthode de rééchantillonnage ("Montecarlo" ou "Bootstrap")
        
    Returns:
        list: Liste des provisions (réelle + simulées)
    """
    try:
        print(f"🔍 estimation - Début avec méthode: {method}, N: {N}")
        list_provision = []
        
        # Calculer la provision réelle
        provisions = provision(lending_df, recovery_df)
        list_provision.append(provisions)
        print(f"✅ Provision réelle calculée: {provisions}")
        
        # Normaliser la méthode
        method_lower = method.lower()
        if method_lower == "montecarlo":
            print(f"🚀 Lancement de {N} simulations Monte Carlo...")
            for i in tqdm(range(N), desc="Monte Carlo"):
                temp_lending = montecarlo(lending_df)
                temp_recovery = montecarlo(recovery_df)
                provisions = provision(temp_lending, temp_recovery)
                list_provision.append(provisions)
            
            # Générer le fichier CSV pour Monte Carlo
            df_provisions = pd.DataFrame(list_provision, columns=['Montant_Provision_montecarlo'])
            df_provisions.to_csv('provisions_montecarlo.csv', index=False, sep=';')
            print(f"✅ {len(list_provision)} provisions Monte Carlo calculées")
            
        elif method_lower == "bootstrap":
            print(f"🚀 Lancement de {N} simulations Bootstrap...")
            for i in tqdm(range(N), desc="Bootstrap"):
                temp_lending = bootstrap(lending_df)
                temp_recovery = bootstrap(recovery_df)
                provisions = provision(temp_lending, temp_recovery)
                list_provision.append(provisions)
            
            # Générer le fichier CSV pour Bootstrap
            df_provisions = pd.DataFrame(list_provision, columns=['Montant_Provision_bootstrap'])
            df_provisions.to_csv('provisions_bootstrap.csv', index=False, sep=';')
            print(f"✅ {len(list_provision)} provisions Bootstrap calculées")
        else:
            print(f"❌ Méthode inconnue: {method}")
            return list_provision
        
        print(f"🎉 Estimation terminée - {len(list_provision)} provisions au total")
        return list_provision
        
    except Exception as e:
        print(f"❌ Erreur dans estimation: {e}")
        import traceback
        traceback.print_exc()
        return list_provision  # Retourner au moins la provision réelle

def clean(data):
    """
    Nettoie les données en supprimant les valeurs extrêmes (1% et 99%)
    """
    try:
        if len(data) == 0:
            return data
        
        data_array = np.array(data).flatten()
        lower_bound = np.percentile(data_array, 1)
        upper_bound = np.percentile(data_array, 99)
        
        cleaned_data = data_array[(data_array >= lower_bound) & (data_array <= upper_bound)]
        return cleaned_data.tolist()
    
    except Exception as e:
        print(f"Erreur dans clean: {e}")
        return data

def calculate_risk_metrics(provisions_list, alpha=0.95):
    """
    Calcule les métriques de risque basées sur les provisions simulées
    """
    try:
        if not provisions_list or len(provisions_list) < 2:
            return {
                'percentiles': {},
                'confidence_interval': {},
                'mean': 0,
                'std': 0
            }
        
        # Nettoyer les données
        cleaned_provisions = clean(provisions_list[1:])  # Exclure la provision réelle
        
        if not cleaned_provisions:
            return {
                'percentiles': {},
                'confidence_interval': {},
                'mean': 0,
                'std': 0
            }
        
        # Calculer les percentiles
        percentiles = {
            '1%': float(np.percentile(cleaned_provisions, 1)),
            '2.5%': float(np.percentile(cleaned_provisions, 2.5)),
            '5%': float(np.percentile(cleaned_provisions, 5)),
            '25%': float(np.percentile(cleaned_provisions, 25)),
            '50%': float(np.percentile(cleaned_provisions, 50)),
            '75%': float(np.percentile(cleaned_provisions, 75)),
            '95%': float(np.percentile(cleaned_provisions, 95)),
            '97.5%': float(np.percentile(cleaned_provisions, 97.5)),
            '99%': float(np.percentile(cleaned_provisions, 99))
        }
        
        # Calculer l'intervalle de confiance
        alpha_lower = (1 - alpha) / 2
        alpha_upper = 1 - alpha_lower
        
        confidence_interval = {
            'lower': float(np.percentile(cleaned_provisions, alpha_lower * 100)),
            'upper': float(np.percentile(cleaned_provisions, alpha_upper * 100)),
            'alpha': alpha
        }
        
        return {
            'percentiles': percentiles,
            'confidence_interval': confidence_interval,
            'mean': float(np.mean(cleaned_provisions)),
            'std': float(np.std(cleaned_provisions))
        }
    
    except Exception as e:
        print(f"Erreur dans calculate_risk_metrics: {e}")
        return {
            'percentiles': {},
            'confidence_interval': {},
            'mean': 0,
            'std': 0
        }

def get_provision_for_risk_level(provisions_list, risk_level):
    """
    Calcule la provision pour un niveau de risque donné
    """
    try:
        if not provisions_list or len(provisions_list) < 2:
            return 0
        
        cleaned_provisions = clean(provisions_list[1:])
        if not cleaned_provisions:
            return 0
        
        percentile = 100 - risk_level
        return float(np.percentile(cleaned_provisions, percentile))
    
    except Exception as e:
        print(f"Erreur dans get_provision_for_risk_level: {e}")
        return 0

def get_risk_level_for_provision(provisions_list, target_provision):
    """
    Calcule le niveau de risque pour une provision donnée
    """
    try:
        if not provisions_list or len(provisions_list) < 2:
            return 0
        
        cleaned_provisions = clean(provisions_list[1:])
        if not cleaned_provisions:
            return 0
        
        # Calculer le percentile correspondant à la provision
        percentile = np.percentile(cleaned_provisions, [p for p in range(1, 100)])
        closest_idx = np.argmin(np.abs(percentile - target_provision))
        risk_level = 100 - (closest_idx + 1)
        
        return float(risk_level)
    
    except Exception as e:
        print(f"Erreur dans get_risk_level_for_provision: {e}")
        return 0

def calculate_real_cumulative(lending_df, recovery_df):
    """
    Calcule la trajectoire cumulative réelle pour l'affichage
    """
    try:
        sommes_lending = calculer_somme(lending_df)
        sommes_recovery = calculer_somme(recovery_df)
        
        if not sommes_lending or not sommes_recovery:
            return []
        
        min_length = min(len(sommes_lending), len(sommes_recovery))
        sommes_lending = sommes_lending[:min_length]
        sommes_recovery = sommes_recovery[:min_length]
        
        resultats_finaux = []
        resultat_precedent = 0
        
        for i in range(len(sommes_lending)):
            difference_ligne_actuelle = sommes_lending[i] - sommes_recovery[i]
            resultat_cumulatif = resultat_precedent + difference_ligne_actuelle
            resultats_finaux.append(resultat_cumulatif)
            resultat_precedent = resultat_cumulatif
        
        return resultats_finaux
    
    except Exception as e:
        print(f"Erreur dans calculate_real_cumulative: {e}")
        return []


