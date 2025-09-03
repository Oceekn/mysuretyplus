import threading
import json
from django.shortcuts import render
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from django.http import JsonResponse

from .models import Simulation
from .serializers import (
    SimulationSerializer, 
    SimulationCreateSerializer, 
    RiskCalculationSerializer,
    SimulationStatusSerializer
)
from .calculations import (
    estimation, 
    calculate_risk_metrics, 
    get_provision_for_risk_level, 
    get_risk_level_for_provision,
    calculate_real_cumulative
)

class SimulationListCreateView(generics.ListCreateAPIView):
    queryset = Simulation.objects.all()
    serializer_class = SimulationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Simulation.objects.filter(user=self.request.user).order_by('-created_at')

    def perform_create(self, serializer):
        print(f"🔍 SimulationListCreateView - Création d'une nouvelle simulation")
        simulation = serializer.save(user=self.request.user)
        print(f"✅ Simulation créée avec ID: {simulation.id}")
        
        # Traiter les fichiers uploadés
        try:
            print(f"📁 Traitement des fichiers uploadés pour la simulation {simulation.id}")
            simulation.process_uploaded_files()
            simulation.save()
            print(f"✅ Fichiers traités pour la simulation {simulation.id}")
            
            # Lancer la simulation en arrière-plan
            print(f"🚀 Lancement de la simulation {simulation.id} en arrière-plan")
            self._run_simulation_background(simulation)
            
        except Exception as e:
            print(f"❌ Erreur lors du traitement des fichiers pour la simulation {simulation.id}: {e}")
            simulation.status = 'failed'
            simulation.save()
            raise e

    def _run_simulation_background(self, simulation):
        """Lance la simulation en arrière-plan"""
        def run_simulation():
            try:
                print(f"🔍 Début de la simulation {simulation.id}")
                simulation.status = 'running'
                simulation.save()
                
                # Récupérer les DataFrames depuis le modèle
                lending_df = simulation.get_lending_dataframe()
                recovery_df = simulation.get_recovery_dataframe()
                
                print(f"📊 DataFrames récupérés - Lending: {lending_df.shape if lending_df is not None else 'None'}, Recovery: {recovery_df.shape if recovery_df is not None else 'None'}")
                
                if lending_df is None or recovery_df is None:
                    raise Exception("Impossible de charger les données")
                
                # Lancer l'estimation avec la nouvelle logique
                print(f"🚀 Lancement de l'estimation - Méthode: {simulation.method}, Échantillons: {simulation.num_samples}")
                provisions_list = estimation(
                    lending_df=lending_df,
                    recovery_df=recovery_df,
                    alpha=simulation.alpha,
                    N=simulation.num_samples,
                    method=simulation.method
                )
                
                print(f"✅ Estimation terminée - {len(provisions_list)} provisions calculées")
                
                if not provisions_list:
                    raise Exception("Aucun résultat de simulation")
                
                # Calculer la provision réelle (premier élément)
                real_provision = provisions_list[0]
                simulated_provisions = provisions_list[1:]  # Exclure la provision réelle
                
                print(f"💰 Provision réelle: {real_provision}")
                print(f"📈 Provisions simulées: {len(simulated_provisions)} valeurs")
                
                # Calculer les métriques de risque
                risk_metrics = calculate_risk_metrics(simulated_provisions, simulation.alpha)
                print(f"📊 Métriques de risque calculées")
                
                # Calculer la trajectoire cumulative réelle
                real_cumulative = calculate_real_cumulative(lending_df, recovery_df)
                print(f"📈 Trajectoire réelle calculée - {len(real_cumulative)} points")
                
                # Sauvegarder les résultats
                simulation.real_provision = real_provision
                simulation.set_simulated_provisions_list(simulated_provisions)
                simulation.set_percentiles_dict(risk_metrics['percentiles'])
                simulation.set_confidence_interval_dict(risk_metrics['confidence_interval'])
                simulation.set_real_cumulative_list(real_cumulative)
                simulation.status = 'completed'
                simulation.save()
                
                print(f"✅ Simulation {simulation.id} terminée avec succès!")
                
            except Exception as e:
                print(f"❌ Erreur dans la simulation {simulation.id}: {e}")
                import traceback
                traceback.print_exc()
                simulation.status = 'failed'
                simulation.save()
        
        # Lancer dans un thread séparé
        thread = threading.Thread(target=run_simulation)
        thread.daemon = True
        thread.start()

class SimulationDetailView(generics.RetrieveAPIView):
    queryset = Simulation.objects.all()
    serializer_class = SimulationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Simulation.objects.filter(user=self.request.user)

class SimulationStatusView(generics.RetrieveAPIView):
    queryset = Simulation.objects.all()
    serializer_class = SimulationStatusSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Simulation.objects.filter(user=self.request.user)

class SimulationResultsView(generics.RetrieveAPIView):
    queryset = Simulation.objects.all()
    serializer_class = SimulationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Simulation.objects.filter(user=self.request.user)

    def retrieve(self, request, *args, **kwargs):
        simulation = self.get_object()
        
        print(f"🔍 SimulationResultsView - Simulation {simulation.id}")
        print(f"   Status: {simulation.status}")
        
        if simulation.status != 'completed':
            return Response(
                {'error': 'Simulation non terminée'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Récupérer les données pour l'affichage
        lending_df = simulation.get_lending_dataframe()
        recovery_df = simulation.get_recovery_dataframe()
        real_cumulative = simulation.get_real_cumulative_list()
        
        # Préparer les données pour les graphiques
        simulated_provisions = simulation.get_simulated_provisions_list()
        percentiles = simulation.get_percentiles_dict()
        confidence_interval = simulation.get_confidence_interval_dict()
        
        print(f"📊 Données récupérées:")
        print(f"   Trajectoire réelle: {len(real_cumulative)} points")
        print(f"   Provisions simulées: {len(simulated_provisions)} valeurs")
        print(f"   Percentiles: {len(percentiles)} clés")
        print(f"   Intervalle de confiance: {len(confidence_interval)} clés")
        
        # Générer des données simulées pour l'affichage (premiers échantillons)
        simulated_cumulative_data = []
        if simulated_provisions and len(simulated_provisions) > 0:
            # Pour la démonstration, générer quelques trajectoires simulées
            num_samples_to_show = min(10, len(simulated_provisions))
            for i in range(num_samples_to_show):
                # Générer une trajectoire simulée basée sur la provision
                provision_value = simulated_provisions[i]
                trajectory = []
                cumulative = 0
                
                # Utiliser la même longueur que la trajectoire réelle
                for j in range(len(real_cumulative)):
                    # Générer une trajectoire plus réaliste
                    progress = j / len(real_cumulative)
                    # Variation autour de la trajectoire réelle avec la provision comme guide
                    base_value = real_cumulative[j] if j < len(real_cumulative) else 0
                    variation = (provision_value - real_cumulative[-1]) * progress * (0.8 + 0.4 * (i / num_samples_to_show))
                    cumulative = base_value + variation
                    trajectory.append(cumulative)
                
                simulated_cumulative_data.append(trajectory)
        
        print(f"🎯 Trajectoires simulées générées: {len(simulated_cumulative_data)}")
        
        response_data = {
            'id': simulation.id,
            'method': simulation.method,
            'num_samples': simulation.num_samples,
            'alpha': simulation.alpha,
            'real_provision': simulation.real_provision,
            'real_cumulative': real_cumulative,
            'simulated_provisions': simulated_provisions[:100],  # Limiter pour l'affichage
            'simulated_cumulative': simulated_cumulative_data,
            'percentiles': percentiles,
            'confidence_interval': confidence_interval,
            'status': simulation.status,
            'created_at': simulation.created_at,
            'completed_at': simulation.completed_at
        }
        
        print(f"✅ Données envoyées au frontend:")
        print(f"   ID: {response_data['id']}")
        print(f"   Méthode: {response_data['method']}")
        print(f"   Provisions simulées: {len(response_data['simulated_provisions'])}")
        print(f"   Trajectoires simulées: {len(response_data['simulated_cumulative'])}")
        
        return Response(response_data)

class RiskCalculationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, simulation_id):
        print(f"🔍 RiskCalculationView - Calcul pour simulation {simulation_id}")
        print(f"   Données reçues: {request.data}")
        
        serializer = RiskCalculationSerializer(data=request.data)
        if serializer.is_valid():
            calculation_type = serializer.validated_data['calculation_type']
            print(f"   Type de calcul: {calculation_type}")
            
            # Récupérer la simulation spécifique
            try:
                simulation = Simulation.objects.get(
                    id=simulation_id,
                    user=request.user, 
                    status='completed'
                )
                print(f"✅ Simulation trouvée: {simulation.id}")
            except Simulation.DoesNotExist:
                print(f"❌ Simulation {simulation_id} non trouvée")
                return Response(
                    {'error': 'Simulation non trouvée ou non terminée'}, 
                    status=status.HTTP_404_NOT_FOUND
                )
            
            provisions = simulation.get_simulated_provisions_list()
            print(f"📊 Provisions récupérées: {len(provisions)} valeurs")
            print(f"   Exemples: {provisions[:5]}")
            
            if not provisions:
                print(f"❌ Aucune provision disponible")
                return Response(
                    {'error': 'Aucune donnée de simulation disponible'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if calculation_type == 'risk_to_provision':
                risk_level = serializer.validated_data['risk_level']
                print(f"🎯 Calcul provision pour risque {risk_level}%")
                provision_value = get_provision_for_risk_level(provisions, risk_level)
                print(f"💰 Provision calculée: {provision_value}")
                
                result = {
                    'risk_level': risk_level,
                    'provision_value': provision_value,
                    'method': simulation.method
                }
                print(f"✅ Résultat envoyé: {result}")
                return Response(result)
            
            elif calculation_type == 'provision_to_risk':
                target_provision = serializer.validated_data['target_provision']
                print(f"🎯 Calcul risque pour provision {target_provision}")
                risk_level = get_risk_level_for_provision(provisions, target_provision)
                print(f"⚠️ Risque calculé: {risk_level}%")
                
                result = {
                    'target_provision': target_provision,
                    'risk_level': risk_level,
                    'method': simulation.method
                }
                print(f"✅ Résultat envoyé: {result}")
                return Response(result)
            else:
                print(f"❌ Type de calcul inconnu: {calculation_type}")
        
        print(f"❌ Erreurs de validation: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class APIRootView(APIView):
    def get(self, request):
        return Response({
            'message': 'API d\'évaluation du risque de crédit',
            'endpoints': {
                'simulations': '/api/simulations/',
                'simulation_status': '/api/simulations/{id}/status/',
                'simulation_results': '/api/simulations/{id}/results/',
                'risk_calculation': '/api/risk-calculation/',
            }
        })
